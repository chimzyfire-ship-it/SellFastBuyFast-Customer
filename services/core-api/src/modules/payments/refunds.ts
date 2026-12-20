import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { PaystackClient } from '../../lib/paystack.js';
import { financeReady, query } from '../admin/admin.store.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { transitionOrder } from '../orders/orderStateMachine.js';

const response = z.object({
  id: z.coerce.number().int().positive().safe(),
  status: z.string(),
  amount: z.number().int().positive().safe(),
  currency: z.literal('NGN'),
  reference: z.string().optional(),
  transaction: z.union([z.object({ reference: z.string() }), z.number().int().positive().safe()]),
});

// Commit the dispatch marker before network I/O. After a timeout, only look up
// the original reference. Never assume that an unanswered POST failed.
export async function processRefund() {
  if (!financeReady()) return false;
  const [job] = await query(sql`with due as (
      select r.id, r.submitted_at is null as submit, p.provider_reference as charge,
        p.raw_response->>'id' as charge_id
      from refunds r join payment_attempts p on p.id=r.payment_attempt_id
      join admin_refund_reviews a on a.refund_id=r.id and a.status='approved'
      where r.status='initialized' and r.next_check_at<=now()
      order by r.next_check_at limit 1 for update of r skip locked
    )
    update refunds r set submitted_at=coalesce(submitted_at,now()),next_check_at=now()+interval '2 minutes',
      provider_ref_code=coalesce(provider_ref_code,'refund-'||r.id)
    from due where r.id=due.id returning r.*,due.charge,due.charge_id,due.submit`);
  if (!job) return false;
  const ref = String(job.provider_ref_code);
  const amount = Number(job.amount_minor);
  const data = job.submit
    ? [await PaystackClient.createRefund(String(job.charge), amount, ref)]
    : await PaystackClient.findRefund(ref);
  const matches = z
    .array(response)
    .parse(data)
    .filter(
      (row) =>
        (row.reference === ref || (job.provider_id && String(row.id) === job.provider_id)) &&
        (typeof row.transaction === 'number'
          ? String(row.transaction) === job.charge_id
          : row.transaction.reference === job.charge) &&
        (!row.reference || row.reference === ref) &&
        (!job.provider_id || String(row.id) === job.provider_id) &&
        row.amount === amount,
    );
  if (matches.length !== 1) throw new Error('Refund needs provider reconciliation.');
  const result = matches[0];
  await db.transaction(async (tx) => {
    const [order] = await tx.execute(sql`select * from orders where id=${job.order_id} for update`);
    const [current] = await tx.execute(sql`select * from refunds where id=${job.id} for update`);
    if (current.status !== 'initialized') return;
    const success = result.status === 'processed';
    const failed = result.status === 'failed';
    await tx.execute(sql`update refunds set provider_id=${String(result.id)},
      status=${success ? 'successful' : failed ? 'failed' : 'initialized'}::refund_status_type,
      next_check_at=case when ${success || failed} then null else now()+interval '2 minutes' end,
      updated_at=now() where id=${job.id}`);
    if (!success && !failed) return;
    if (success) {
      // Reverse the actual collection entries. Late payments went straight to
      // refunds payable. A return reverses merchandise only, per its review.
      const lines = await tx.execute(sql`select a.account_code, l.amount_minor from journal_entries e
        join journal_lines l on l.journal_entry_id=e.id join ledger_accounts a on a.id=l.account_id
        where e.reference in (${'payment:' + job.charge},${'payment:' + job.charge + ':refund-due'})
        and l.direction='credit' and (a.account_code='2001' or ${order.status === 'cancelled'})`);
      await LedgerService.postJournalEntry(
        {
          reference: 'refund:' + job.id,
          entryType: 'refund_settled',
          narration: 'Verified refund ' + job.id,
          lines: [
            ...lines.map((row) => ({
              accountCode: String(row.account_code),
              direction: 'debit' as const,
              amountMinor: Number(row.amount_minor),
            })),
            { accountCode: '1000', direction: 'credit', amountMinor: amount },
          ],
        },
        tx,
      );
      if (order.status !== 'cancelled')
        await transitionOrder(tx, String(job.order_id), 'refunded', undefined, 'Refund confirmed');
      await tx.execute(sql`update return_requests set status='completed',updated_at=now()
        where order_id=${job.order_id} and status in ('received','refund_initiated')`);
      await tx.execute(sql`update admin_refund_reviews set status='processed' where refund_id=${job.id}`);
    }
    await tx.execute(sql`insert into notifications(user_id,type,title,body,data)
      values(${order.buyer_id},'refund_update',${success ? 'Refund processed' : 'Refund needs attention'},
        ${success ? 'Paystack processed your refund. Your bank may take time to show it.' : 'Contact support with your order number so we can trace the refund.'},
        jsonb_build_object('orderId',${job.order_id}::uuid))`);
  });
  return true;
}
