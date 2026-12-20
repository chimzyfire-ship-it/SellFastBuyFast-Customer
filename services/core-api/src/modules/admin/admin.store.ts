import { textArray } from "./admin.policy.js";
import { sql, SQL } from "drizzle-orm";
import { db } from "../../db/client.js";
import { config, paystackConfigured } from "../../lib/config.js";
import { errors } from "../../lib/errors.js";
import {
  Actor,
  AdminRecord,
  sections,
  sectionPolicy,
  actionsFor,
  assertVersion,
  staffRoles,
  ListInput,
  cursorCodec,
  requestFingerprint,
} from "./admin.policy.js";
export const financeReady = () =>
  config.admin.financeEnabled && paystackConfigured();
export async function query<
  T extends Record<string, unknown> = Record<string, unknown>,
>(statement: SQL): Promise<T[]> {
  return (await db.execute(statement)) as unknown as T[];
}
export async function freshStaff(
  actor: Actor,
  roles: readonly string[] = staffRoles,
  requireMfa = true,
): Promise<Actor> {
  const [profile] = await query(
    sql`select p.id,a.status,a.valid_after from profiles p left join admin_staff_access a on a.id=p.id where p.id=${actor.id} for share of p`,
  );
  if (
    !profile ||
    profile.status === "revoked" ||
    (profile.valid_after &&
      (!actor.issuedAt ||
        actor.issuedAt <=
          Math.floor(new Date(String(profile.valid_after)).getTime() / 1000)))
  )
    throw errors.forbidden(
      "Your staff session is no longer valid. Sign in again.",
    );
  const grants = await query(
    sql`select role::text from user_roles where user_id=${actor.id}`,
  );
  const current = { ...actor, roles: grants.map((g) => String(g.role)) };
  if (!current.roles.some((r) => roles.includes(r))) throw errors.forbidden();
  if (requireMfa && config.admin.requireMfa && actor.aal !== "aal2")
    throw errors.forbidden(
      "Authenticator verification is required for staff operations.",
    );
  return current;
}
export async function audit(
  actor: Actor,
  section: string,
  id: string,
  action: string,
  note: string,
  requestId?: string,
) {
  await db.execute(
    sql`insert into audit_events(actor_id,action,resource_type,resource_id,metadata) values(${actor.id},${action},${sections[section]?.resource ?? section},${id},${JSON.stringify({ note, requestId })}::jsonb)`,
  );
}
export async function event(type: string, payload: Record<string, unknown>) {
  await db.execute(
    sql`insert into outbox_events(type,payload) values(${type},${JSON.stringify(payload)}::jsonb)`,
  );
}
export async function notify(
  userId: string,
  type: string,
  title: string,
  body: string,
  data: Record<string, unknown>,
) {
  await db.execute(
    sql`insert into notifications(user_id,type,title,body,data) values(${userId},${type},${title},${body},${JSON.stringify(data)}::jsonb)`,
  );
}
export async function notifyMerchant(
  merchantId: string,
  type: string,
  body: string,
  data: Record<string, unknown>,
) {
  await db.execute(
    sql`insert into notifications(user_id,type,title,body,data) select distinct user_id,${type},'Marketplace review update',${body},${JSON.stringify(data)}::jsonb from merchant_members where merchant_id=${merchantId}`,
  );
}
export async function lockRecord(
  section: string,
  id: string,
  version: unknown,
  actor: Actor,
): Promise<AdminRecord> {
  const p = sectionPolicy(section, actor);
  let table = p.table;
  if (section === "access") {
    const inv = await query(
      sql`select id from admin_invitations where id=${id}`,
    );
    if (inv[0]) table = "admin_invitations";
  } else if (section === "refunds") {
    const review = await query(
      sql`select id from admin_refund_reviews where id=${id}`,
    );
    if (!review[0]) table = "refunds";
  }
  const [r] = await query(
    sql`select admin_version::text as version from ${sql.identifier(table)} where id=${id} for update`,
  );
  if (!r) throw errors.notFound();
  assertVersion(r.version, version);
  return readRecord(section, id, actor);
}
export async function touch(section: string, id: string) {
  const table = sections[section]?.table;
  if (!table || section === "audit")
    throw errors.validation("Unsupported record.");
  await db.execute(
    sql`update ${sql.identifier(table)} set updated_at=clock_timestamp() where id=${id}`,
  );
}
// Signup grants buyer to everyone. A merchant membership or a staff grant alone
// is not a shopper relationship. Keep dual-use accounts reachable for orders,
// support and privacy work, including after an operator restricts purchases.
export const customerScope = sql`(
  (exists (select 1 from user_roles u where u.user_id=w.id and u.role='buyer')
    and not exists (select 1 from merchant_members m where m.user_id=w.id)
    and not exists (select 1 from user_roles u where u.user_id=w.id and u.role<>'buyer')
    and not exists (select 1 from admin_staff_access a where a.id=w.id))
  or exists (select 1 from orders o where o.buyer_id=w.id)
  or exists (select 1 from support_tickets t where t.user_id=w.id)
  or w.status in ('restricted', 'deletion_requested')
)`;

function canReviewStores(actor: Actor) {
  return actor.roles.some(role => sections.merchants.roles.includes(role));
}

export async function readRecord(
  section: string,
  id: string,
  actor: Actor,
): Promise<AdminRecord> {
  sectionPolicy(section, actor);
  const [row] = await query(
    sql`select w.record,c.assigned_to,p.full_name as assigned_name,c.priority,c.due_at,c.escalated_at from admin_workspace_records w left join admin_case_metadata c on c.section=w.section and c.resource_id=w.id left join profiles p on p.id=c.assigned_to where w.section=${section} and w.id=${id}
        ${section === "customers" ? sql`and ${customerScope}` : sql.empty()}`,
  );
  if (!row) throw errors.notFound();
  return decorate(section, row, actor);
}
function decorate(
  section: string,
  row: Record<string, unknown>,
  actor: Actor,
): AdminRecord {
  const r: AdminRecord = {
    ...(row.record as AdminRecord),
    ...(row.also_merchant ? { alsoMerchant: true } : {}),
    assignedTo: row.assigned_to ?? null,
    assignedToName: row.assigned_name ?? null,
    priority: row.priority ?? (row.record as AdminRecord).priority ?? "normal",
    dueAt: row.due_at ?? null,
    escalatedAt: row.escalated_at ?? null,
  };
  r.allowedActions = actionsFor(section, r, actor, financeReady());
  if (["payouts", "refunds"].includes(section) && !financeReady())
    r.actionBlockReason =
      "Financial processing is deferred until the dedicated payment integration is enabled and verified.";
  return r;
}
export async function listRecords(
  section: string,
  input: ListInput,
  actor: Actor,
) {
  sectionPolicy(section, actor);
  const column = input.sort === "updated_desc" ? "updated_at" : "created_at";
  const asc = input.sort === "created_asc";
  const scope = requestFingerprint(
    actor.id,
    section,
    { q: input.q, status: input.status, sort: input.sort },
    null,
  );
  // Dedicated secret is required in production; service secret is already server-only in development.
  const secret =
    config.admin.cursorSecret ||
    (!config.isProduction ? config.supabaseServiceRoleKey : "");
  if (secret.length < 32)
    throw errors.unavailable(
      "CURSOR_CONFIG_REQUIRED",
      "Secure pagination is not configured.",
    );
  const codec = cursorCodec(secret);
  const cursor = input.cursor ? codec.decode(input.cursor, scope) : null;
  const timestamp = sql`w.${sql.identifier(column)}`;
  const conditions = [sql`w.section=${section}`];
  if (section === "customers") conditions.push(customerScope);
  if (input.q) {
    const term = "%" + input.q.replace(/[\\%_]/g, "\\$&") + "%";
    conditions.push(
      sql`concat_ws(' ',w.id::text,w.record->>'name',w.record->>'title',w.record->>'subject',w.record->>'reference',w.record->>'email',w.record->>'phone',w.record->>'merchantName',w.record->>'customerName',w.record->>'actorName',
        w.record->>'sku',w.record->>'storeSlug',w.record->>'providerReference',w.record->>'trackingNumber',
        w.record->>'merchantId',w.record->>'customerId',w.record->>'orderId',w.record->>'resourceId') ilike ${term}`,
    );
  }
  // Count matches before status and pagination so each tab describes the same search.
  const statusCounts = section === "customers"
    ? await query<{ status: string; count: number }>(sql`
        select w.status,count(*)::int as count from admin_workspace_records w
        where ${sql.join(conditions, sql` and `)} group by w.status`)
    : undefined;
  if (input.status) {
    if (section === "merchants" && input.status === "in_review") {
      conditions.push(
        sql`w.status in ('in_review', 'not_registered') and (w.record->>'sellingStatus' is null or w.record->>'sellingStatus' not in ('suspended', 'rejected'))`,
      );
    } else {
      conditions.push(sql`w.status=${input.status}`);
    }
  }
  if (cursor)
    conditions.push(
      asc
        ? sql`(${timestamp},w.id)>(${cursor.key}::timestamptz,${cursor.id}::uuid)`
        : sql`(${timestamp},w.id)<(${cursor.key}::timestamptz,${cursor.id}::uuid)`,
    );
  const storeContext = section === "customers" && canReviewStores(actor)
    ? sql`exists(select 1 from merchant_members m where m.user_id=w.id) as also_merchant,`
    : sql.empty();
  const rows = await query(
    sql`select ${storeContext} w.record,${timestamp}::text as sort_key,w.id,c.assigned_to,p.full_name as assigned_name,c.priority,c.due_at,c.escalated_at from admin_workspace_records w left join admin_case_metadata c on c.section=w.section and c.resource_id=w.id left join profiles p on p.id=c.assigned_to where ${sql.join(conditions, sql` and `)} order by ${timestamp} ${asc ? sql`asc` : sql`desc`},w.id ${asc ? sql`asc` : sql`desc`} limit ${input.limit + 1}`,
  );
  const page = rows.slice(0, input.limit);
  const last = page.at(-1);
  return {
    ...(statusCounts && { statusCounts }),
    items: page.map((r) => decorate(section, r, actor)),
    nextCursor:
      rows.length > input.limit && last
        ? codec.encode(scope, String(last.sort_key), String(last.id))
        : null,
  };
}
export async function detailRecord(section: string, id: string, actor: Actor) {
  const record = await readRecord(section, id, actor);
  const resource = sections[section].resource;
  const activity = await query(
    sql`select a.id,a.action,p.full_name as "actorName",a.created_at as "createdAt",a.metadata->>'note' as note from audit_events a left join profiles p on p.id=a.actor_id where a.resource_id=${id} and a.resource_type=any(${textArray([resource, section, ...(section === "merchants" ? ["merchant_verification"] : [])])}) order by a.created_at desc,a.id desc limit 200`,
  );
  const notes = await query(
    sql`select n.id,n.note,p.full_name as "actorName",n.created_at as "createdAt",'Internal note' as title from admin_notes n join profiles p on p.id=n.actor_id where n.section=${section} and n.resource_id=${id} order by n.created_at,n.id`,
  );
  const data: Record<string, unknown> = {
    record,
    activity,
    notes,
    media: [],
    documents: [],
    messages: [],
    variants: [],
    items: [],
    tracking: [],
    entries: [],
  };
  if (section === "customers") {
    if (canReviewStores(actor)) {
      data.stores = await query(sql`
        select m.id,m.business_name as name from merchant_members mm
        join merchants m on m.id=mm.merchant_id
        where mm.user_id=${id} order by m.business_name,m.id limit 10`);
    }
    // Customers and orders both use the customer care policy.
    sectionPolicy("orders", actor);
    data.recentOrders = await query(sql`
      select o.id, o.order_number as reference, o.status, o.total_amount_minor::text as "totalMinor",
        o.updated_at as "updatedAt", m.business_name as "merchantName"
      from orders o join merchants m on m.id=o.merchant_id
      where o.buyer_id=${id} order by o.updated_at desc, o.id desc limit 5`);
  }
  if (section === "catalogue") {
    const [shipping] = await query(
      sql`select weight_kg::text as "weightKg",dimensions_cm as "dimensionsCm",return_policy::text as "returnPolicy",warranty::text as warranty,highlights,specifications from products where id=${id}`,
    );
    if (shipping) data.record = { ...record, ...shipping };
    data.media = await query(
      sql`select id,media_url as url,alt_text as alt from product_media where product_id=${id} and media_type='image' order by sort_order,id`,
    );
    data.variants = await query(
      sql`select v.id,v.title as name,v.sku,v.price_minor::text as "priceMinor",coalesce(i.available_quantity,0) as available,coalesce(i.reserved_quantity,0) as reserved from product_variants v left join inventory_levels i on i.variant_id=v.id where v.product_id=${id} order by v.created_at,v.id`,
    );
  }
  if (section === "merchants") {
    const [v] = await query(
      sql`select id,id_document_url,utility_bill_url,created_at from merchant_verifications where merchant_id=${id} order by updated_at desc limit 1`,
    );
    if (v)
      data.documents = [
        ["identity", v.id_document_url, "Identity document"],
        ["utility", v.utility_bill_url, "Utility bill"],
      ]
        .filter(([, url]) => url)
        .map(([kind, , name]) => ({
          id: `${v.id}:${kind}`,
          name,
          type: kind,
          createdAt: v.created_at,
        }));
  }
  if (section === "orders") {
    const [pricing] = await query(sql`select subtotal_minor::text as "subtotalMinor", delivery_fee_minor::text as "deliveryFeeMinor",
      included_vat_minor::text as "includedVatMinor", total_amount_minor::text as "totalAmountMinor",
      pricing_policy_version as "policyVersion" from orders where id=${id}`);
    data.pricing = pricing;
    const [booking] = await query(sql`select status as "bookingStatus",provider_id as "bookingReference"
      from shipbubble_bookings where order_id=${id}`);
    if(booking) data.record = {...record,...booking};
    data.items = await query(
      sql`select l.id,v.product_id as "productId",l.product_title as name,l.variant_title as "variantName",
        l.quantity,l.total_minor::text as "totalMinor"
        from order_lines l join product_variants v on v.id=l.variant_id
        where l.order_id=${id} order by l.created_at,l.id`,
    );
    data.tracking = await query(
      sql`select e.id,e.status as title,e.note,e.occurred_at as "createdAt" from shipment_events e join shipments s on s.id=e.shipment_id where s.order_id=${id} order by e.occurred_at,e.id`,
    );
    const [s] = await query(
      sql`select id,pickup_evidence_url,delivery_evidence_url,created_at from shipments where order_id=${id}`,
    );
    if (s)
      data.documents = [
        ["pickup", s.pickup_evidence_url, "Pickup evidence"],
        ["delivery", s.delivery_evidence_url, "Delivery evidence"],
      ]
        .filter(([, url]) => url)
        .map(([kind, , name]) => ({
          id: `${s.id}:${kind}`,
          name,
          type: kind,
          createdAt: s.created_at,
        }));
  }
  if (section === "returns") {
    const [r] = await query(
      sql`select evidence_url,created_at from return_requests where id=${id}`,
    );
    if (r?.evidence_url)
      data.documents = [
        {
          id: `${id}:return`,
          name: "Customer return evidence",
          type: "return",
          createdAt: r.created_at,
        },
      ];
  }
  if (section === "support")
    data.messages = await query(
      sql`select m.id,m.body,m.sender_role as "senderRole",p.full_name as "senderName",m.created_at as "createdAt" from support_ticket_messages m join profiles p on p.id=m.sender_id where m.ticket_id=${id} order by m.created_at,m.id`,
    );
  if (section === "content")
    data.media = [
      { url: record.imageUrl, alt: record.altText, label: record.title },
    ];
  if (["payouts", "refunds", "reconciliation"].includes(section)) {
    const linked = String(
      record.payoutId ?? (section === "payouts" ? id : (record.orderId ?? "")),
    );
    data.entries = await query(
      sql`select l.id,e.reference,a.account_name as "accountName",l.direction,l.amount_minor::text as "amountMinor",l.created_at as "createdAt" from journal_lines l join journal_entries e on e.id=l.journal_entry_id join ledger_accounts a on a.id=l.account_id where (e.reference=any(${textArray([`payout-hold:${linked}`, `payout-dispatch:${linked}`, `payout-settled:${linked}`, `payout-returned:${linked}`, `payout-rejected:${linked}`, `payment:${linked}`, `escrow-release:${linked}`])}) or e.reference in (select 'payment:'||provider_reference from payment_attempts where order_id=${record.orderId ?? null}::uuid)) order by l.created_at,l.id`,
    );
  }
  if (section === "payouts") {
    const balances = await query(
      sql`select a.account_code,coalesce(sum(case when l.direction='credit' then l.amount_minor else -l.amount_minor end),0)::text as balance from ledger_accounts a left join journal_lines l on l.account_id=a.id where a.merchant_id=${record.merchantId} group by a.id`,
    );
    record.availableMinor =
      balances.find((b) => String(b.account_code).endsWith(":available"))
        ?.balance ?? null;
    record.heldMinor =
      balances.find((b) => String(b.account_code).endsWith(":hold"))?.balance ??
      null;
  }
  return data;
}
