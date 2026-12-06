import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';

const minor = z.number().int().nonnegative().safe();
export const statementRows = z.array(z.object({
  orderNumber: z.string().min(1).max(100),
  courierCostMinor: minor.nullable(),
  paymentFeeMinor: minor.nullable(),
}).strict()).max(100_000).refine(rows => new Set(rows.map(row => row.orderNumber)).size === rows.length,
  'Combine statement charges per order before reconciliation.');

// Each captured order is compared once. Missing evidence stays NULL, including for a free delivery.
export function reconcileCosts(from: string, until: string, costs: z.infer<typeof statementRows>) {
  return db.execute(sql`
    with paid as (
      select o.*, count(*) as captures, sum(a.amount_minor) as captured_minor
      from orders o join payment_attempts a on a.order_id=o.id
      where a.status='successful' and o.created_at >= ${from}::timestamptz and o.created_at < ${until}::timestamptz
      group by o.id
    ), actual as (
      select * from jsonb_to_recordset(${JSON.stringify(costs)}::jsonb)
        as s("orderNumber" text, "courierCostMinor" bigint, "paymentFeeMinor" bigint)
    )
    select coalesce(o.order_number,s."orderNumber") as "orderNumber", o.status,
      o.captured_minor::text as "capturedMinor", o.captures::int as "captureCount",
      (select array_agg(distinct l.category_id_at_checkout) from order_lines l where l.order_id=o.id) as "categoryIds",
      o.delivery_fee_minor::text as "deliveryCollectedMinor", s."courierCostMinor"::text as "courierCostMinor",
      (o.delivery_fee_minor - s."courierCostMinor")::text as "deliveryDifferenceMinor",
      o.platform_commission_minor::text as "grossCommissionMinor", o.commission_vat_minor::text as "commissionVatMinor",
      s."paymentFeeMinor"::text as "paymentFeeMinor",
      case when o.status='completed' then (o.subtotal_minor - o.platform_commission_minor)::text end as "merchantProceedsMinor",
      case when o.status='completed' and o.captures=1 then (o.platform_commission_minor - o.commission_vat_minor
        + o.delivery_fee_minor - s."courierCostMinor" - s."paymentFeeMinor")::text end as "contributionBeforeOtherCostsMinor",
      case when o.id is null then 'order_outside_paid_selection'
        when o.captures>1 then 'multiple_captures'
        when s."courierCostMinor" is null or s."paymentFeeMinor" is null then 'missing_statement_cost'
        when o.delivery_fee_minor <> s."courierCostMinor" then 'delivery_difference' else 'matched' end as reconciliation
    from paid o full join actual s on s."orderNumber"=o.order_number order by 1
  `);
}
