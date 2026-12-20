import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { config } from '../../lib/config.js';
import { transitionOrder } from '../orders/orderStateMachine.js';

const shipment = z.object({
  order_id: z.string().regex(/^SB-[A-Za-z0-9-]{1,100}$/),
  status: z.enum(['pending', 'confirmed', 'picked_up', 'in_transit', 'completed', 'cancelled']),
  tracking_url: z.string().nullish(),
  waybill_document: z.string().nullish(),
});
function safeUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return url.hostname.endsWith('.shipbubble.com') ||
      url.hostname === 'shipbubble.com' ||
      url.hostname === 'storage.googleapis.com'
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export async function processShipment() {
  if (!config.fulfilment.bookingEnabled || !config.fulfilment.shipbubbleApiKey) return false;
  // An interrupted label purchase requires operator review. Never buy a second label on timeout.
  await db.execute(sql`update shipbubble_bookings set status='review',next_check_at=null
    where status='submitting' and next_check_at<=now()`);
  const [job] = await db.execute(sql`with due as (
    select b.order_id,b.status='queued' as submit,q.request_token,q.courier_id,q.service_code
    from shipbubble_bookings b join delivery_quotes q on q.order_id=b.order_id join orders o on o.id=b.order_id
    where b.status in ('queued','booked') and b.next_check_at<=now()
      and (o.status='processing' or (o.status='in_transit' and b.status='booked'))
    order by b.next_check_at limit 1 for update of b skip locked
  ) update shipbubble_bookings b set next_check_at=now()+interval '3 minutes',
    status=case when due.submit then 'submitting' else 'booked' end, updated_at=now()
    from due where due.order_id=b.order_id returning b.*,due.submit,due.request_token,due.courier_id,due.service_code`);
  if (!job) return false;
  const path = job.submit ? '' : '/list/' + encodeURIComponent(String(job.provider_id));
  const res = await fetch('https://api.shipbubble.com/v1/shipping/labels' + path, {
    method: job.submit ? 'POST' : 'GET',
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + config.fulfilment.shipbubbleApiKey,
      'Content-Type': 'application/json',
    },
    body: job.submit
      ? JSON.stringify({
          request_token: job.request_token,
          courier_id: job.courier_id,
          service_code: job.service_code,
        })
      : undefined,
  });
  if (!res.ok) throw new Error('Carrier unavailable');
  const { data } = z.object({ status: z.literal('success'), data: z.unknown() }).parse(await res.json());
  const label = job.submit
    ? shipment.parse(data)
    : z.object({ results: z.array(shipment).length(1) }).parse(data).results[0];
  if (!job.submit && label.order_id !== job.provider_id) throw new Error('Shipment reference mismatch');
  await db.transaction(async (tx) => {
    const [order] = await tx.execute(sql`select * from orders where id=${job.order_id} for update`);
    const [parcel] = await tx.execute(sql`select * from shipments where order_id=${job.order_id} for update`);
    const terminal = ['completed', 'cancelled'].includes(label.status);
    await tx.execute(sql`update shipbubble_bookings set provider_id=${label.order_id},
      tracking_url=coalesce(${safeUrl(label.tracking_url)},tracking_url),
      waybill_url=coalesce(${safeUrl(label.waybill_document)},waybill_url),
      status=${label.status === 'cancelled' ? 'review' : terminal ? 'completed' : 'booked'}, provider_status=${label.status},
      next_check_at=case when ${terminal} then null else now()+interval '3 minutes' end,updated_at=now()
      where order_id=${job.order_id}`);
    if (
      order.status === 'processing' &&
      parcel.status === 'packed' &&
      ['picked_up', 'in_transit', 'completed'].includes(label.status)
    ) {
      await tx.execute(sql`update shipments set status='in_transit',carrier='Shipbubble',tracking_code=${label.order_id},
        shipped_at=now(),updated_at=now() where id=${parcel.id}`);
      await tx.execute(sql`insert into shipment_events(shipment_id,status,note)
        values(${parcel.id},'in_transit','Pickup confirmed by Shipbubble')`);
      await transitionOrder(tx, String(order.id), 'in_transit', undefined, 'Carrier confirmed pickup');
      await tx.execute(sql`update orders set tracking_code=${label.order_id} where id=${order.id}`);
      await tx.execute(sql`insert into outbox_events(type,payload) values('order.shipped',
        jsonb_build_object('orderId',${order.id}::uuid,'shipmentId',${parcel.id}::uuid,'trackingCode',${label.order_id}::text))`);
      await tx.execute(sql`insert into notifications(user_id,type,title,body,data) values(${order.buyer_id},
        'order_shipped','Order shipped','The courier has collected your order.',jsonb_build_object('orderId',${order.id}::uuid))`);
    }
    // A carrier status alone is not proof of delivery. Keep the existing evidence check.
    if (terminal && job.provider_status !== label.status) {
      await tx.execute(sql`insert into shipment_events(shipment_id,status,note) select id,status,
        ${label.status === 'completed' ? 'Courier reported delivery. Proof pending review.' : 'Courier cancelled pickup. Contact support.'}
        from shipments where id=${parcel.id}`);
    }
  });
  return true;
}
