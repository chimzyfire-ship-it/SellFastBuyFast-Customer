import { sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { config } from '../../lib/config.js';

type Executor = Pick<typeof db, 'execute'>;
export type Rule = {
  id: string; merchant_id: string | null; category_id: string | null; product_id: string | null;
  commission_bps: number | null; delivery_vat_bps: number | null; commission_vat_bps: number | null;
  goods_vat_bps: number | null; treatment: string | null;
};

export async function applicableRules(exec: Executor, merchant: string, categories: string[], products: string[]) {
  const rows = await exec.execute(sql`select distinct on (merchant_id,category_id,product_id)
    id::text as version,merchant_id,category_id,product_id,commission_bps,delivery_vat_bps,commission_vat_bps,goods_vat_bps,treatment
    from listing_pricing_rules where effective_at<=statement_timestamp() and
    (merchant_id is null or (merchant_id=${merchant} and category_id in (select jsonb_array_elements_text(${JSON.stringify(categories)}::jsonb)::uuid)
     and (product_id is null or product_id in (select jsonb_array_elements_text(${JSON.stringify(products)}::jsonb)::uuid))))
    order by merchant_id,category_id,product_id,effective_at desc,listing_pricing_rules.id desc`);
  return rows.map(row => ({ ...row, id: String(row.version) })) as Rule[];
}

export function platformPricing(rules: Rule[]) {
  const base = rules.find(rule => !rule.merchant_id);
  return base ? { ...config.pricing, platformCommissionBps: base.commission_bps, deliveryVatBps: base.delivery_vat_bps,
    commissionVatBps: base.commission_vat_bps, policyVersion: 'platform-' + base.id } : config.pricing;
}

export function listingPricing(rules: Rule[], category: string | null, product: string | null, legacyVat: number | null) {
  const platform = platformPricing(rules);
  const categoryRule = rules.find(r => r.merchant_id && r.category_id === category && !r.product_id);
  const productRule = product && rules.find(r => r.product_id === product && r.category_id === category);
  const rule = productRule || categoryRule;
  const legacy = !productRule && legacyVat !== null;
  return {
    commissionBps: productRule && productRule.commission_bps !== null ? productRule.commission_bps : categoryRule?.commission_bps ?? platform.platformCommissionBps,
    vatBps: legacy ? legacyVat : rule?.goods_vat_bps ?? null,
    treatment: legacy ? 'classified' : rule?.treatment ?? 'review',
    version: [platform.policyVersion, categoryRule?.id, productRule && productRule.id].filter(Boolean).join('/'),
  };
}
