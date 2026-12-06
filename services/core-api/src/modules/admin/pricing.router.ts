import { Router } from 'express';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { errors, sendError } from '../../lib/errors.js';
import { idempotency } from '../../middleware/idempotency.js';
import { commission, includedVat } from '../orders/pricing.js';
import { applicableRules, listingPricing, platformPricing } from '../orders/listingPricing.js';
import { freshStaff } from './admin.store.js';

const bps = z.number().int().min(0).max(10000);
const schema = z.object({
  scope: z.enum(['platform','listing']), merchantSlug: z.string().max(160).optional(),
  categoryId: z.string().uuid().optional(), productId: z.string().uuid().optional(),
  commissionBps: bps.nullable(), deliveryVatBps: bps.nullable(), commissionVatBps: bps.nullable(),
  treatment: z.enum(['taxable','zero-rated','exempt','review']).nullable(), goodsVatBps: bps.nullable(),
  effectiveAt: z.string().datetime().nullable(), reason: z.string().trim().min(10).max(500),
  revision: z.string().regex(/^\d+$/).optional(),
}).strict().superRefine((r, ctx) => {
  const valid = r.scope === 'platform'
    ? !r.merchantSlug && !r.categoryId && !r.productId && !r.treatment && r.goodsVatBps === null &&
      [r.commissionBps,r.deliveryVatBps,r.commissionVatBps].every(rate => rate !== null)
    : r.merchantSlug && r.categoryId && r.treatment && r.deliveryVatBps === null && r.commissionVatBps === null &&
      (r.treatment === 'taxable' ? (r.goodsVatBps ?? 0)>0 : r.treatment === 'review' ? r.goodsVatBps === null : r.goodsVatBps === 0);
  if (!valid) ctx.addIssue({code:'custom', message:'Check the rates and scope of this pricing rule.'});
});

export const pricingRouter = Router();
pricingRouter.use(async (req,res,next) => {
  try { await freshStaff(req.user!, ['operations_admin']); next(); } catch (e) { sendError(res,e); }
});

pricingRouter.get('/', async (_req,res) => {
  try {
    const categories = await db.execute(sql`select id,name,slug from categories order by name,slug`);
    const changes = await db.execute(sql`select r.id::text,r.effective_at,r.reason,r.commission_bps,r.delivery_vat_bps,
      r.commission_vat_bps,r.treatment,r.goods_vat_bps,c.name as category,m.business_name as merchant,p.title as product
      from listing_pricing_rules r left join merchants m on m.id=r.merchant_id left join categories c on c.id=r.category_id
      left join products p on p.id=r.product_id order by r.id desc limit 50`);
    // Submitted listings enter this worklist automatically. Resolving a supplier/category
    // can clear several listings and covers subsequent uploads in the same category.
    const review = await db.execute(sql`select p.id,p.title,p.category_id,m.slug as merchant,c.name as category
      from products p join merchants m on m.id=p.merchant_id left join categories c on c.id=p.category_id
      left join product_vat_rates legacy on legacy.product_id=p.id
      left join lateral (select r.treatment,r.product_id from listing_pricing_rules r
        where r.merchant_id=p.merchant_id and r.category_id=p.category_id and (r.product_id=p.id or r.product_id is null)
        and r.effective_at<=statement_timestamp() order by (r.product_id is not null) desc,r.effective_at desc,r.id desc limit 1) rule on true
      where p.status in ('pending_approval','published') and case when rule.product_id is not null then rule.treatment='review'
        else legacy.product_id is null and coalesce(rule.treatment,'review')='review' end
      order by p.created_at,p.id limit 50`);
    const base = platformPricing(await applicableRules(db,'00000000-0000-0000-0000-000000000000',[],[]));
    res.json({success:true,data:{categories,changes,base,review}});
  } catch(e) { sendError(res,e); }
});

for (const action of ['preview','activate']) {
  pricingRouter.post('/' + action, idempotency('pricing-' + action), async (req,res) => {
    try {
      const r = schema.parse(req.body);
      const result = await db.transaction(async tx => {
        let merchant: string | null = null;
        let legacy: number | null = null;
        if (r.scope === 'listing') {
          const [match] = await tx.execute(sql`select m.id from merchants m,categories c where m.slug=${r.merchantSlug!} and c.id=${r.categoryId!}`);
          if (!match) throw errors.validation('Check the merchant slug and category.');
          merchant = String(match.id);
          if (r.productId) {
            const [item] = await tx.execute(sql`select v.rate_bps from products p left join product_vat_rates v on v.product_id=p.id
              where p.id=${r.productId} and p.merchant_id=${merchant} and p.category_id=${r.categoryId!}`);
            if (!item) throw errors.validation('This product does not belong to the selected merchant and category.');
            legacy = item.rate_bps == null ? null : Number(item.rate_bps);
          }
        }
        // Administration is infrequent. One transaction lock also covers changes to inherited rates.
        await tx.execute(sql`select pg_advisory_xact_lock(624731819)`);
        const [head] = await tx.execute(sql`select coalesce(max(id),0)::text as revision from listing_pricing_rules`);
        const revision = String(head.revision);
        const rules = await applicableRules(tx,merchant ?? '00000000-0000-0000-0000-000000000000',r.categoryId ? [r.categoryId] : [],r.productId ? [r.productId] : []);
        const current = listingPricing(rules,r.categoryId ?? null,r.productId ?? null,legacy);
        if (action === 'preview') {
          const hypothetical = { id:'preview',merchant_id:merchant,category_id:r.categoryId ?? null,product_id:r.productId ?? null,
            commission_bps:r.commissionBps,delivery_vat_bps:r.deliveryVatBps,commission_vat_bps:r.commissionVatBps,
            treatment:r.treatment,goods_vat_bps:r.goodsVatBps };
          const next = listingPricing([hypothetical,...rules],r.categoryId ?? null,r.productId ?? null,legacy);
          const sample = (rule: typeof current) => ({
            proceeds: rule.commissionBps === null ? null : 1075000 - commission(1075000,rule.commissionBps),
            vat: rule.vatBps === null ? null : includedVat(1075000,rule.vatBps),
          });
          return {revision, current:sample(current), proposed:sample(next)};
        }
        if (r.effectiveAt && Date.parse(r.effectiveAt) <= Date.now()) throw errors.validation('Choose a future time or leave it blank for immediate activation.');
        if (r.revision !== revision) throw errors.conflict('PRICING_CHANGED','Pricing changed. Preview the rule again.');
        await tx.execute(sql`insert into listing_pricing_rules(merchant_id,category_id,product_id,commission_bps,delivery_vat_bps,
          commission_vat_bps,treatment,goods_vat_bps,effective_at,created_by,reason) values
          (${merchant},${r.categoryId ?? null},${r.productId ?? null},${r.commissionBps},${r.deliveryVatBps},${r.commissionVatBps},
          ${r.treatment},${r.goodsVatBps},coalesce(${r.effectiveAt}::timestamptz,statement_timestamp()),${req.user!.id},${r.reason})`);
        return {saved:true};
      });
      res.json({success:true,data:result});
    } catch(e) { sendError(res,e); }
  });
}
