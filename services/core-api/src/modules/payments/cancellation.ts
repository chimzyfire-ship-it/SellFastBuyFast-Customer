import { sql } from 'drizzle-orm';
import type { db } from '../../db/client.js';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function reviewCancellation(tx: Tx, orderId: string, reason: string) {
  await tx.execute(sql`insert into admin_refund_reviews(order_id, amount_minor, reason, cancellation)
    select id, total_amount_minor, ${reason}, true from orders
    where id=${orderId} and status='cancelled'
    on conflict(order_id) where status in ('review_required','approved') do nothing`);
}
