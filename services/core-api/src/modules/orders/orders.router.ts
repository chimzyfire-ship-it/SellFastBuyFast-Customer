import { reviewCancellation } from '../payments/cancellation.js';
import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { requireAuth } from '../../middleware/auth.js';
import { rateLimit } from '../../middleware/rateLimit.js';
import { idempotency } from '../../middleware/idempotency.js';
import { db } from '../../db/client.js';
import {
  orders,
  orderLines,
  orderStatusEvents,
  paymentAttempts,
  inventoryLevels,
  inventoryReservations,
  productVariants,
  products,
  merchants,
  deliveryQuotes,
  outboxEvents,
  shipmentEvents,
  shipments,
} from '../../db/schema.js';
import { config } from '../../lib/config.js';
import { AppError, errors, sendError } from '../../lib/errors.js';
import { PaystackClient } from '../../lib/paystack.js';
import { transitionOrder } from './orderStateMachine.js';
import { recordInventoryTransaction } from '../inventory/inventory.service.js';

import { commission, includedVat, pricingUnavailable } from './pricing.js';
import { deliveryInput, parcelForQuote, quoteDelivery } from '../fulfilment/deliveryQuote.js';

export const ordersRouter = Router();

const CheckoutSchema = deliveryInput.extend({ deliveryQuoteId: z.string().uuid() });

const CancelSchema = z.object({
  reason: z.string().min(2).max(500).optional(),
});

function newOrderNumber(): string {
  const now = new Date();
  const stamp = now.toISOString().slice(2, 10).replace(/-/g, '');
  const rand = Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0');
  return `ORD-${stamp}-${rand}`;
}

ordersRouter.put('/:id/lines/:lineId/rating', requireAuth,
  rateLimit({ windowMs: 60_000, max: 30, keyBy: req => req.user!.id }),
  async (req, res) => {
    try {
      const input = z.object({ id: z.string().uuid(), lineId: z.string().uuid(), stars: z.number().int().min(1).max(5),
        feedback: z.enum(['as_described', 'good_value', 'well_made', 'different', 'quality_issue']).nullish() })
        .safeParse({ ...req.params, stars: req.body?.stars, feedback: req.body?.feedback });
      if (!input.success) throw errors.validation('Select a delivered item and a rating from 1 to 5.');
      const { id, lineId, stars, feedback } = input.data;
      const [saved] = await db.execute(sql`
        insert into product_ratings (buyer_id, product_id, order_line_id, stars, feedback)
        select o.buyer_id, v.product_id, l.id, ${stars}, ${feedback ?? null}
        from orders o
        join order_lines l on l.order_id = o.id
        join product_variants v on v.id = l.variant_id
        join shipments s on s.order_id = o.id
        where o.id = ${id} and o.buyer_id = ${req.user!.id} and l.id = ${lineId}
          and o.status in ('delivered', 'completed') and s.delivered_at is not null
          and not exists (select 1 from merchant_members mm where mm.merchant_id = o.merchant_id and mm.user_id = o.buyer_id)
        on conflict (product_id, buyer_id) do update
          set stars = excluded.stars, feedback = case when ${feedback === undefined} then product_ratings.feedback else excluded.feedback end, order_line_id = excluded.order_line_id, updated_at = now()
        returning stars`);
      if (!saved) throw errors.notFound('No eligible delivered item found.');
      res.json({ success: true, data: { stars: saved.stars } });
    } catch (err) {
      sendError(res, err);
    }
  },
);

ordersRouter.post('/delivery-quote', requireAuth,
  rateLimit({ windowMs: 60_000, max: 10, keyBy: req => req.user!.id }),
  async (req, res) => {
    try {
      if (!req.user!.email || !req.user!.emailConfirmed) throw errors.validation('Add and verify an email under Profile before checkout.');
      const input = deliveryInput.parse(req.body);
      const quote = await quoteDelivery(input, req.user!.id, req.user!.email);
      res.json({ success: true, data: quote });
    } catch (err) {
      sendError(res, err);
    }
  },
);

// POST /v1/orders/checkout
ordersRouter.post(
  '/checkout',
  requireAuth,
  rateLimit({ windowMs: 60_000, max: 10, keyBy: (req) => req.user?.id ?? req.ip ?? 'anon' }),
  idempotency('checkout'),
  async (req: Request, res: Response) => {
    try {
      if (config.paymentMode !== 'paystack') {
        throw new AppError(
          'PAYMENT_MODULE_DEFERRED',
          'Checkout is unavailable while the payment module is in mock mode.',
          503
        );
      }
      if (!req.user!.email || !req.user!.emailConfirmed) throw errors.validation('Add and verify an email under Profile before checkout.');
      const parseResult = CheckoutSchema.safeParse(req.body);
      if (!parseResult.success) {
        throw errors.validation(parseResult.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      }

      const { merchantId, items, deliveryAddress } = parseResult.data;
      const buyerId = req.user!.id;
      const variantIds = items.map((i) => i.variantId);
      const result = await db.transaction(async (tx) => {
        // Profile lock serializes checkout with an admin purchase restriction.
        await tx.execute(sql`select id from profiles where id=${req.user!.id} for share`);
        const controls = await tx.execute(sql`select restricted,deletion_requested_at from admin_customer_controls where id=${req.user!.id}`);
        if (controls[0]?.restricted || controls[0]?.deletion_requested_at) throw errors.forbidden('New purchases are unavailable while this account is under review.');

        // Merchant eligibility is checked while locked. The client may show
        // vacation stores for discovery, but the server remains authoritative
        // before it reserves stock or initializes a payment attempt.
        const [merchant] = await tx
          .select({
            id: merchants.id,
            name: merchants.businessName,
            status: merchants.status,
            registrationState: merchants.registrationState,
            vacationMode: merchants.vacationMode,
          })
          .from(merchants)
          .where(eq(merchants.id, merchantId))
          .limit(1)
          .for('update');
        if (!merchant || merchant.status !== 'active' || merchant.registrationState !== 'registered' || merchant.vacationMode) {
          throw errors.conflict(
            'MERCHANT_UNAVAILABLE',
            'This store is temporarily unavailable for checkout. Remove its items and try another merchant.'
          );
        }

        // Lock inventory rows in deterministic order to serialize concurrent checkouts
        const lockedInventory = await tx
          .select({ variantId: inventoryLevels.variantId, availableQuantity: inventoryLevels.availableQuantity })
          .from(inventoryLevels)
          .where(inArray(inventoryLevels.variantId, variantIds))
          .orderBy(asc(inventoryLevels.variantId))
          .for('update');

        const inventoryByVariant = new Map(lockedInventory.map((row) => [row.variantId, row.availableQuantity]));

        const dbVariants = await tx
          .select({
            variantId: productVariants.id,
            variantTitle: productVariants.title,
            priceMinor: productVariants.priceMinor,
            productId: products.id,
            productTitle: products.title,
            categoryId: products.categoryId,
            productStatus: products.status,
            merchantId: products.merchantId,
          })
          .from(productVariants)
          .innerJoin(products, eq(productVariants.productId, products.id))
          .where(inArray(productVariants.id, variantIds)).for('share');

        if (dbVariants.length !== variantIds.length) {
          throw errors.validation('One or more items in cart are invalid.');
        }

        for (const v of dbVariants) {
          if (v.productStatus !== 'published') {
            throw errors.validation(`Product '${v.productTitle}' is not available for purchase.`);
          }
          if (v.merchantId !== merchantId) {
            throw errors.conflict('MULTI_MERCHANT_NOT_ALLOWED', 'V1 checkout is limited to a single merchant.');
          }
        }

        for (const item of items) {
          const available = inventoryByVariant.get(item.variantId) ?? 0;
          const v = dbVariants.find((d) => d.variantId === item.variantId)!;
          if (available < item.quantity) {
            throw errors.insufficientStock(`Insufficient stock for ${v.productTitle}.`);
          }
        }

        const [quote] = await tx.select().from(deliveryQuotes).where(and(
          eq(deliveryQuotes.id, parseResult.data.deliveryQuoteId),
          eq(deliveryQuotes.buyerId, buyerId), isNull(deliveryQuotes.orderId),
          sql`${deliveryQuotes.expiresAt} > clock_timestamp()`,
        )).for('update');
        const parcel = quote && await parcelForQuote(tx, parseResult.data);
        if (!parcel || parcel.inputHash !== quote.inputHash || parcel.subtotalMinor !== quote.subtotalMinor) {
          throw errors.conflict('DELIVERY_QUOTE_STALE', 'Please refresh your delivery quote before payment.');
        }

        const { platformCommissionBps, deliveryVatBps, commissionVatBps, policyVersion } = parcel.pricing;
        if (platformCommissionBps === null || deliveryVatBps === null || commissionVatBps === null || !policyVersion) {
          throw pricingUnavailable();
        }
        const lineItemsData = items.map(item => {
          const v = dbVariants.find(row => row.variantId === item.variantId)!;
          const tax = parcel.taxLines.find(line => line.variantId === item.variantId)!;
          if (tax.rate === null || tax.amount === null) throw pricingUnavailable();
          const totalMinor = v.priceMinor * item.quantity;
          return {
            variantId: v.variantId, productTitle: v.productTitle, variantTitle: v.variantTitle,
            unitPriceMinor: v.priceMinor, quantity: item.quantity, totalMinor,
            pricingRuleVersion: tax.version, vatTreatment: tax.treatment,
            commissionRateBps: tax.commissionBps!, commissionMinor: commission(totalMinor, tax.commissionBps!),
            categoryIdAtCheckout: v.categoryId, vatRateBps: tax.rate, includedVatMinor: tax.amount,
          };
        });
        const subtotalMinor = parcel.subtotalMinor;
        const platformCommissionMinor = lineItemsData.reduce((sum, line) => sum + line.commissionMinor, 0);
        const deliveryFeeMinor = quote.feeMinor;
        const deliveryVatMinor = includedVat(deliveryFeeMinor, deliveryVatBps);
        const includedVatMinor = lineItemsData.reduce((sum, line) => sum + line.includedVatMinor, deliveryVatMinor);
        const totalAmountMinor = subtotalMinor + deliveryFeeMinor;

        const orderNumber = newOrderNumber();
        const reference = `SFBF-${orderNumber}`;

        const [newOrder] = await tx
          .insert(orders)
          .values({
            orderNumber,
            pricingPolicyVersion: policyVersion, merchantNameAtCheckout: merchant.name,
            includedVatMinor, deliveryVatRateBps: deliveryVatBps, deliveryVatMinor,
            commissionVatRateBps: commissionVatBps, commissionVatMinor: includedVat(platformCommissionMinor, commissionVatBps),
            buyerId,
            merchantId,
            deliveryAddress,
            currency: config.pricing.currency,
            subtotalMinor,
            deliveryFeeMinor,
            platformCommissionMinor,
            totalAmountMinor,
            status: 'pending_payment',
            paymentMethod: 'paystack',
          })
          .returning();

        await tx.update(deliveryQuotes).set({ orderId: newOrder.id }).where(eq(deliveryQuotes.id, quote.id));
        await tx.insert(orderLines).values(lineItemsData.map((line) => ({ ...line, orderId: newOrder.id })));

        const expiresAt = new Date(Date.now() + config.checkout.reservationTtlMinutes * 60_000);
        await tx.insert(inventoryReservations).values(
          items.map((item) => ({
            orderId: newOrder.id,
            variantId: item.variantId,
            quantity: item.quantity,
            expiresAt,
            status: 'active' as const,
          }))
        );

        // Reserve stock atomically: available moves to reserved while rows are locked
        for (const item of items) {
          const availableBefore = inventoryByVariant.get(item.variantId)!;
          await tx
            .update(inventoryLevels)
            .set({
              availableQuantity: sql`${inventoryLevels.availableQuantity} - ${item.quantity}`,
              reservedQuantity: sql`${inventoryLevels.reservedQuantity} + ${item.quantity}`,
              updatedAt: new Date(),
            })
            .where(eq(inventoryLevels.variantId, item.variantId));
          await recordInventoryTransaction(tx, {
            variantId: item.variantId,
            delta: -item.quantity,
            actionType: 'checkout_reserve',
            balanceAfter: availableBefore - item.quantity,
            referenceId: newOrder.id,
            actorId: buyerId,
            note: 'Stock reserved for checkout pending payment.',
          });
        }

        const [attempt] = await tx
          .insert(paymentAttempts)
          .values({
            orderId: newOrder.id,
            provider: 'paystack',
            providerReference: reference,
            amountMinor: totalAmountMinor,
            currency: config.pricing.currency,
            status: 'initialized',
          })
          .returning();

        return { order: newOrder, attempt };
      });

      let authorizationUrl: string | null = null;
      try {
        const init = await PaystackClient.initializeTransaction({
          reference: result.attempt.providerReference,
          amountMinor: result.order.totalAmountMinor,
          email: req.user!.email,
          callbackUrl: process.env.PAYSTACK_CALLBACK_URL,
          metadata: { orderId: result.order.id, orderNumber: result.order.orderNumber },
        });
        authorizationUrl = init.authorizationUrl;
        await db
          .update(paymentAttempts)
          .set({ accessCode: init.accessCode, rawResponse:{authorizationUrl:init.authorizationUrl}, updatedAt: new Date() })
          .where(eq(paymentAttempts.id, result.attempt.id));
      } catch {
        authorizationUrl = null;
      }

      res.status(201).json({
        success: true,
        data: {
          orderId: result.order.id,
          orderNumber: result.order.orderNumber,
          reference: result.attempt.providerReference,
          amountMinor: result.order.totalAmountMinor,
          currency: result.order.currency,
          status: result.order.status,
          paymentAuthorizationUrl: authorizationUrl,
        },
      });
    } catch (err) {
      sendError(res, err);
    }
  }
);

// A receipt can only reference a payment whose amount and currency were verified.
const buyerOrderFields = {
  order: {
    id: orders.id, orderNumber: orders.orderNumber, merchantId: orders.merchantId, buyerId: orders.buyerId,
    status: orders.status, currency: orders.currency, createdAt: orders.createdAt, updatedAt: orders.updatedAt,
    deliveryAddress: orders.deliveryAddress, returnWindowEndsAt: orders.returnWindowEndsAt, trackingCode: orders.trackingCode,
    subtotalMinor: orders.subtotalMinor, deliveryFeeMinor: orders.deliveryFeeMinor, totalAmountMinor: orders.totalAmountMinor,
    includedVatMinor: orders.includedVatMinor, deliveryVatMinor: orders.deliveryVatMinor, paymentMethod: orders.paymentMethod,
  },
  merchantName: sql<string>`coalesce(${orders.merchantNameAtCheckout}, ${merchants.businessName})`,
  paymentReference: sql<string | null>`(select provider_reference from payment_attempts
    where order_id=${orders.id} and status='successful' order by updated_at, id limit 1)`,
};

const buyerLineFields = {
  productId: productVariants.productId,
  myFeedback: sql<string | null>`(select r.feedback from product_ratings r
    where r.product_id = ${productVariants.productId} and r.buyer_id = ${orders.buyerId})`,
  myRating: sql<number | null>`(select r.stars from product_ratings r
    where r.product_id = ${productVariants.productId} and r.buyer_id = ${orders.buyerId})`,
  canRate: sql<boolean>`(${orders.status} in ('delivered','completed')
    and exists (select 1 from shipments s where s.order_id = ${orders.id} and s.delivered_at is not null)
    and not exists (select 1 from merchant_members mm where mm.merchant_id = ${orders.merchantId} and mm.user_id = ${orders.buyerId}))`,
  id: orderLines.id, orderId: orderLines.orderId, variantId: orderLines.variantId, productTitle: orderLines.productTitle,
  variantTitle: orderLines.variantTitle, unitPriceMinor: orderLines.unitPriceMinor, quantity: orderLines.quantity,
  totalMinor: orderLines.totalMinor, includedVatMinor: orderLines.includedVatMinor, vatRateBps: orderLines.vatRateBps,
};

// GET /v1/orders
ordersRouter.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
    const list = await db
      .select(buyerOrderFields)
      .from(orders)
      .innerJoin(merchants, eq(merchants.id, orders.merchantId))
      .where(eq(orders.buyerId, req.user!.id))
      .orderBy(desc(orders.createdAt))
      .limit(100);

    const ids = list.map((item) => item.order.id);
    const lines = ids.length > 0
      ? await db.select(buyerLineFields).from(orderLines)
      .innerJoin(orders, eq(orders.id, orderLines.orderId))
      .innerJoin(productVariants, eq(productVariants.id, orderLines.variantId))
      .where(inArray(orderLines.orderId, ids))
      : [];
    res.json({
      success: true,
      data: list.map(({ order, merchantName, paymentReference }) => ({
        ...order,
        merchantName, paymentReference,
        lines: lines.filter((line) => line.orderId === order.id),
      })),
    });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /v1/orders/:id
ordersRouter.get('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw errors.validation('Invalid order id.');

    const [record] = await db.select(buyerOrderFields).from(orders)
      .innerJoin(merchants, eq(merchants.id, orders.merchantId))
      .where(and(eq(orders.id, id), eq(orders.buyerId, req.user!.id))).limit(1);
    if (!record) throw errors.notFound('Order not found.');
    const { order, merchantName, paymentReference } = record;

    const lines = await db.select(buyerLineFields).from(orderLines)
      .innerJoin(orders, eq(orders.id, orderLines.orderId))
      .innerJoin(productVariants, eq(productVariants.id, orderLines.variantId))
      .where(eq(orderLines.orderId, order.id));
    const events = await db
      .select()
      .from(orderStatusEvents)
      .where(eq(orderStatusEvents.orderId, order.id))
      .orderBy(asc(orderStatusEvents.createdAt));

    const [shipment] = await db.select({carrier:shipments.carrier,status:shipments.status,trackingCode:shipments.trackingCode,
      id:shipments.id,shippedAt:shipments.shippedAt,deliveredAt:shipments.deliveredAt}).from(shipments).where(eq(shipments.orderId, order.id)).limit(1);
    const logisticsEvents = shipment
      ? await db.select().from(shipmentEvents)
          .where(eq(shipmentEvents.shipmentId, shipment.id))
          .orderBy(asc(shipmentEvents.occurredAt))
      : [];

    const [quote] = await db.select({ deliveryEta: deliveryQuotes.deliveryEta, courierName: deliveryQuotes.courierName })
      .from(deliveryQuotes).where(eq(deliveryQuotes.orderId, id)).limit(1);
    const [refund] = await db.execute(sql`select a.amount_minor::text as "amountMinor",
      coalesce(r.status::text,a.status) as status,coalesce(r.updated_at,a.updated_at) as "updatedAt"
      from admin_refund_reviews a left join refunds r on r.id=a.refund_id
      where a.order_id=${order.id} order by a.created_at desc limit 1`);
    res.json({ success: true, data: { ...order, refund: refund ?? null, merchantName, paymentReference, lines, statusEvents: events, shipment, shipmentEvents: logisticsEvents, deliveryQuote: quote ?? null } });
  } catch (err) {
    sendError(res, err);
  }
});

// POST /v1/orders/:id/cancel (buyer, only before merchant acceptance)
ordersRouter.post('/:id/cancel', requireAuth, idempotency('order-cancel'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw errors.validation('Invalid order id.');
    const parsed = CancelSchema.safeParse(req.body);
    if (!parsed.success) throw errors.validation(parsed.error.message);

    await db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(eq(orders.id, id)).limit(1).for('update');
      if (!order || order.buyerId !== req.user!.id) throw errors.notFound('Order not found.');

      await transitionOrder(tx, id, 'cancelled', req.user!.id, parsed.data.reason ?? 'Cancelled by buyer');

      const releasable = await tx
        .select()
        .from(inventoryReservations)
        .where(sql`${inventoryReservations.orderId} = ${id} AND ${inventoryReservations.status} = ${order.status === 'payment_confirmed' ? 'committed' : 'active'}`)
        .orderBy(asc(inventoryReservations.variantId));

      for (const reservation of releasable) {
        await tx
          .update(inventoryReservations)
          .set({ status: 'released' })
          .where(eq(inventoryReservations.id, reservation.id));

        const [updatedInventory] = await tx
          .update(inventoryLevels)
          .set({
            availableQuantity: sql`${inventoryLevels.availableQuantity} + ${reservation.quantity}`,
            ...(reservation.status === 'active' ? { reservedQuantity: sql`${inventoryLevels.reservedQuantity} - ${reservation.quantity}` } : {}),
            updatedAt: new Date(),
          })
          .where(eq(inventoryLevels.variantId, reservation.variantId))
          .returning({ availableQuantity: inventoryLevels.availableQuantity });
        await recordInventoryTransaction(tx, {
          variantId: reservation.variantId,
          delta: reservation.quantity,
          actionType: 'checkout_release',
          balanceAfter: updatedInventory.availableQuantity,
          referenceId: id,
          actorId: req.user!.id,
          note: 'Buyer cancelled order before merchant acceptance.',
        });
      }

      await tx.insert(outboxEvents).values({
        type: 'order.cancelled',
        payload: { orderId: id, wasPaid: order.status === 'payment_confirmed', reason: parsed.data.reason },
      });

      if (order.status === 'payment_confirmed') {
        await reviewCancellation(tx, id, 'Paid order cancelled before acceptance');
        await tx.insert(outboxEvents).values({
          type: 'refund.requested',
          payload: { orderId: id, reason: parsed.data.reason ?? 'buyer_cancel_after_payment' },
        });
      }
    });

    res.json({ success: true, data: { orderId: id, status: 'cancelled' } });
  } catch (err) {
    sendError(res, err);
  }
});
