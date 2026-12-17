import { sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { sendError } from '../../lib/errors.js';

export const discoveryRouter = Router();

// Return IDs only. The normal catalogue query is authoritative for variant prices,
// approved media and availability, even when a listing changes between requests.
discoveryRouter.get('/collections', async (_req, res) => {
  try {
    const rows = await db.execute(sql`
      with sold as (
        select v.product_id, sum(l.quantity) as units
        from orders o join order_lines l on l.order_id = o.id
        join product_variants v on v.id = l.variant_id
        where o.created_at >= now() - interval '7 days'
          and o.status in ('payment_confirmed','processing','in_transit','delivered','completed')
        group by v.product_id
      ), eligible as (
        select p.id, p.merchant_id, p.created_at, p.is_featured, p.compare_price_minor, sold.units,
               min(v.price_minor) as price
        from products p join merchants m on m.id = p.merchant_id
        join product_variants v on v.product_id = p.id
        join inventory_levels i on i.variant_id = v.id and i.available_quantity > 0
        left join sold on sold.product_id = p.id
        where p.status = 'published' and m.status = 'active' and m.vacation_mode is not true
        group by p.id, sold.units
      ), shops as (
        select distinct on (merchant_id) * from eligible
        order by merchant_id, is_featured desc, created_at desc, id
      )
      (select 'deals' as shelf,id from eligible where compare_price_minor > price
        order by is_featured desc, created_at desc, id limit 8)
      union all
      (select 'trending',id from eligible where units > 0 order by units desc, id limit 8)
      union all
      (select 'budget',id from eligible where price < 2000000
        order by is_featured desc, created_at desc, id limit 8)
      union all
      (select 'shops',id from shops order by is_featured desc, created_at desc, id limit 8)
    `);
    const groups = ['deals','trending','budget','shops'].map(key =>
      [key, rows.filter(row => row.shelf === key).map(row => row.id)]);
    res.json({ success: true, data: Object.fromEntries(groups) });
  } catch (error) { sendError(res, error); }
});

// Generate only bounded, literal alternatives for one edit or an adjacent swap.
// No user-supplied regular expression operators enter the query.
export function suggestionPattern(term: string) {
  const token = term.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(' ').slice(0, 40) || '';
  if (!token) return null;
  if (token.length < 4 || token.length > 16) return token;
  const choices = new Set([token]);
  for (let i = 0; i < token.length; i++) {
    const left = token.slice(0, i);
    const rest = token.slice(i + 1);
    choices.add(left + rest);
    choices.add(left + '.' + rest);
    choices.add(left + '.' + token.slice(i));
    if (rest) choices.add(left + rest[0] + token[i] + rest.slice(1));
  }
  return '(' + [...choices].join('|') + ')';
}

discoveryRouter.get('/suggestions', async (req, res) => {
  try {
    const term = z.string().trim().min(2).max(120).parse(req.query.q);
    const pattern = suggestionPattern(term);
    const data = pattern ? await db.execute(sql`
      with listings as (
        select p.title, m.business_name as store, m.id
        from products p join merchants m on p.merchant_id = m.id
        where p.status = 'published' and m.status = 'active'
      ), choices as (
        select distinct 'product' as kind, title as label, null::text as target from listings where title ~* ${pattern}
        union all
        select distinct 'store', store, id::text from listings where store ~* ${pattern}
        union all
        select 'category', name, slug::text from categories where is_active and parent_id is null and name ~* ${pattern}
      )
      select kind, label, target from choices
      order by (position(lower(${term}) in lower(label)) > 0) desc, kind, length(label), label limit 6
    `) : [];
    res.json({ success: true, data });
  } catch (error) { sendError(res, error); }
});
