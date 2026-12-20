import { processShipment } from '../modules/fulfilment/shipbubble.js';
import { processRefund } from '../modules/payments/refunds.js';
import { leasedJob } from "../modules/operations/runtime.js";
import {
  advanceCampaigns,
  processAdminOutbox,
  detectReconciliationGaps,
} from "../modules/admin/admin.workers.js";
import { financeReady } from "../modules/admin/admin.store.js";
import {
  and,
  asc,
  eq,
  inArray,
  isNull,
  lt,
  lte,
  notInArray,
  sql,
} from "drizzle-orm";
import { db } from "../db/client.js";
import {
  inventoryLevels,
  inventoryReservations,
  merchantBankAccounts,
  orders,
  outboxEvents,
  payouts,
  returnRequests,
} from "../db/schema.js";
import { config } from "../lib/config.js";
import { PaystackClient } from "../lib/paystack.js";
import { transitionOrder } from "../modules/orders/orderStateMachine.js";
import { completeDeliveredOrder } from "../modules/fulfilment/fulfilment.service.js";
import { recordInventoryTransaction } from "../modules/inventory/inventory.service.js";
import {
  settlePayoutTransfer,
  TransferOutcome,
} from "../modules/payouts/payouts.service.js";

export async function releaseExpiredReservations(limit = 100): Promise<number> {
  const candidates = await db
    .selectDistinct({ orderId: inventoryReservations.orderId })
    .from(inventoryReservations)
    .where(
      and(
        eq(inventoryReservations.status, "active"),
        lte(inventoryReservations.expiresAt, new Date()),
      ),
    )
    .limit(limit);

  let released = 0;
  for (const candidate of candidates) {
    released += await db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, candidate.orderId))
        .limit(1)
        .for("update");
      if (!order || order.status !== "pending_payment") return 0;

      const reservations = await tx
        .select()
        .from(inventoryReservations)
        .where(
          and(
            eq(inventoryReservations.orderId, order.id),
            eq(inventoryReservations.status, "active"),
          ),
        )
        .orderBy(asc(inventoryReservations.variantId))
        .for("update");
      if (
        reservations.length === 0 ||
        reservations.every((item) => item.expiresAt > new Date())
      )
        return 0;

      for (const reservation of reservations) {
        await tx
          .update(inventoryReservations)
          .set({ status: "released" })
          .where(eq(inventoryReservations.id, reservation.id));
        const [updatedInventory] = await tx
          .update(inventoryLevels)
          .set({
            availableQuantity: sql`${inventoryLevels.availableQuantity} + ${reservation.quantity}`,
            reservedQuantity: sql`${inventoryLevels.reservedQuantity} - ${reservation.quantity}`,
            updatedAt: new Date(),
          })
          .where(eq(inventoryLevels.variantId, reservation.variantId))
          .returning({ availableQuantity: inventoryLevels.availableQuantity });
        await recordInventoryTransaction(tx, {
          variantId: reservation.variantId,
          delta: reservation.quantity,
          actionType: "checkout_release",
          balanceAfter: updatedInventory.availableQuantity,
          referenceId: order.id,
          note: "Reserved stock released after payment deadline elapsed.",
        });
      }
      await transitionOrder(
        tx,
        order.id,
        "cancelled",
        undefined,
        "Payment reservation expired",
      );
      await tx
        .insert(outboxEvents)
        .values({ type: "order.expired", payload: { orderId: order.id } });
      return reservations.length;
    });
  }
  return released;
}

/**
 * Completes delivered orders only after the persisted inspection deadline and
 * only when no non-terminal return case exists. completeDeliveredOrder locks
 * each order again so a buyer opening a return cannot race the escrow release.
 */
export async function completeEligibleOrders(limit = 100): Promise<number> {
  if (!financeReady()) return 0;
  const now = new Date();
  const candidates = await db
    .selectDistinct({ id: orders.id, deadline: orders.returnWindowEndsAt })
    .from(orders)
    .leftJoin(
      returnRequests,
      and(
        eq(returnRequests.orderId, orders.id),
        notInArray(returnRequests.status, ["rejected", "completed"]),
      ),
    )
    .where(
      and(
        eq(orders.status, "delivered"),
        lte(orders.returnWindowEndsAt, now),
        isNull(returnRequests.id),
      ),
    )
    .orderBy(asc(orders.returnWindowEndsAt))
    .limit(limit);

  let completed = 0;
  for (const candidate of candidates) {
    try {
      await db.transaction((tx) =>
        completeDeliveredOrder(tx, {
          orderId: candidate.id,
          now,
          note: "Automated escrow release after the return window elapsed",
        }),
      );
      completed += 1;
    } catch (err) {
      // A per-order failure (for example, a return opened after the candidate
      // query) must not prevent the remaining eligible orders from releasing.
      console.error(`Could not complete delivered order ${candidate.id}:`, err);
    }
  }
  return completed;
}

async function claimPayoutEvent() {
  return db.transaction(async (tx) => {
    const [event] = await tx
      .select()
      .from(outboxEvents)
      .where(
        and(
          eq(outboxEvents.type, "payout.transfer_requested"),
          inArray(outboxEvents.status, ["pending", "failed","processing"]),
          lt(outboxEvents.attempts, 5),
          lte(outboxEvents.availableAt, new Date()),
        ),
      )
      .orderBy(asc(outboxEvents.createdAt))
      .limit(1)
      .for("update", { skipLocked: true });
    if (!event) return null;

    await tx
      .update(outboxEvents)
      .set({
        status: "processing",
        attempts: event.attempts + 1,
        availableAt: new Date(Date.now()+300000),
        lastError: null,
      })
      .where(eq(outboxEvents.id, event.id));
    return { ...event, attempts: event.attempts + 1 };
  });
}

function terminalTransferOutcome(status: string): TransferOutcome | null {
  if (status === "success") return "successful";
  if (status === "failed") return "failed";
  if (status === "reversed") return "reversed";
  return null;
}

export async function processPayoutOutbox(): Promise<boolean> {
  if (!financeReady()) return false;
  const event = await claimPayoutEvent();
  if (!event) return false;

  try {
    const payload = event.payload as { payoutId?: string; reference?: string };
    if (!payload.payoutId || !payload.reference)
      throw new Error("Malformed payout outbox event.");

    const [record] = await db
      .select({ payout: payouts, bank: merchantBankAccounts })
      .from(payouts)
      .innerJoin(
        merchantBankAccounts,
        eq(merchantBankAccounts.id, payouts.bankAccountId),
      )
      .where(eq(payouts.id, payload.payoutId))
      .limit(1);
    if (!record || record.payout.status !== "processing")
      throw new Error("Payout is not ready for transfer.");
    if (record.payout.providerReference !== payload.reference || record.bank.merchantId!==record.payout.merchantId ||
        !record.bank.isVerified || !record.bank.paystackRecipientCode)
      throw new Error("Payout bank account has no Paystack recipient code.");

    const result = await PaystackClient.createTransfer({
      amountMinor: record.payout.amountMinor,
      recipientCode: record.bank.paystackRecipientCode,
      reference: payload.reference,
      reason: `Marketplace payout ${record.payout.id}`,
    });
    await db
      .update(payouts)
      .set({ paystackTransferCode: result.transferCode, updatedAt: new Date() })
      .where(eq(payouts.id, record.payout.id));

    const outcome = terminalTransferOutcome(result.status);
    if (outcome) {
      await settlePayoutTransfer({
        reference: payload.reference,
        outcome,
        transferCode: result.transferCode,
      });
    }
    await db
      .update(outboxEvents)
      .set({ status: "processed", processedAt: new Date() })
      .where(eq(outboxEvents.id, event.id));
    return true;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown payout worker error.";
    const delayMs = Math.min(
      30 * 60_000,
      30_000 * 2 ** Math.max(0, event.attempts - 1),
    );
    await db
      .update(outboxEvents)
      .set({
        status: "failed",
        lastError: message,
        availableAt: new Date(Date.now() + delayMs),
      })
      .where(eq(outboxEvents.id, event.id));
    return false;
  }
}

export async function reconcileProcessingPayouts(limit = 20): Promise<number> {
  if (!financeReady()) return 0;
  const processing = await db
    .select()
    .from(payouts)
    .where(eq(payouts.status, "processing"))
    .orderBy(asc(payouts.updatedAt))
    .limit(limit);

  let reconciled = 0;
  for (const payout of processing) {
    if (!payout.providerReference) continue;
    try {
      const verified = await PaystackClient.verifyTransfer(
        payout.providerReference,
      );
      const outcome = terminalTransferOutcome(verified.status);
      if (!outcome) continue;
      await settlePayoutTransfer({
        reference: payout.providerReference,
        outcome,
        transferCode: verified.transferCode,
        raw: verified.raw,
      });
      reconciled += 1;
    } catch {
      // The next reconciliation cycle retries provider/network failures.
    }
  }
  return reconciled;
}

/** Non-payment maintenance, shared by the persistent process and scheduled HTTP. */
export async function runNonPaymentMaintenance() {
  return leasedJob("nonpayment-maintenance", async () => {
    await db.execute(sql`delete from delivery_quotes where id in
      (select id from delivery_quotes where order_id is null and expires_at < now()
       order by expires_at limit 100 for update skip locked)`);
    const campaigns = await advanceCampaigns();
    const released = await releaseExpiredReservations(20);
    const invitation = await processAdminOutbox({ invitationsOnly: true });
    return { campaigns, released, invitation };
  });
}
export function startWorkers(): () => Promise<void> {
  const timers: ReturnType<typeof setInterval>[] = [];
  const pending = new Set<Promise<void>>();
  let stopped = false;
  // Keep carrier delays independent from payment jobs and reservation expiry.
  function schedule(name: string, interval: number, work: () => Promise<unknown>) {
    let busy = false;
    const run = () => {
      if (stopped || busy) return;
      busy = true;
      const task = work()
        .then(() => undefined)
        .catch(() => console.error(`${name} failed. Inspect the worker and provider records.`))
        .finally(() => {
          busy = false;
          pending.delete(task);
        });
      pending.add(task);
    };
    run();
    timers.push(setInterval(run, Math.max(1000, interval)));
  }
  const { worker } = config;
  schedule('Maintenance', Math.min(60000, worker.reservationSweepIntervalMs), runNonPaymentMaintenance);
  if (config.fulfilment.bookingEnabled) {
    schedule('Carrier booking and tracking', worker.outboxIntervalMs, processShipment);
  }
  if (financeReady()) {
    schedule('Refund', worker.outboxIntervalMs, processRefund);
    schedule('Payout', worker.outboxIntervalMs, processPayoutOutbox);
    schedule('Payout reconciliation', worker.payoutReconcileIntervalMs, reconcileProcessingPayouts);
    schedule('Order completion', worker.completionSweepIntervalMs, completeEligibleOrders);
    schedule('Finance reconciliation', 60000, async () => {
      await detectReconciliationGaps();
      await processAdminOutbox();
    });
  }
  return async () => {
    stopped = true;
    for (const timer of timers) clearInterval(timer);
    await Promise.allSettled([...pending]);
  };
}
