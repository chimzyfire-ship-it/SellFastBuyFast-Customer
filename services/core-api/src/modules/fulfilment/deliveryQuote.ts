import { createHash } from 'node:crypto';
import { inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { deliveryQuotes } from '../../db/schema.js';
import { config } from '../../lib/config.js';
import { errors } from '../../lib/errors.js';

import { applicableRules, listingPricing, platformPricing } from '../orders/listingPricing.js';
import { includedVat, pricingUnavailable } from '../orders/pricing.js';
import { packedMeasurements } from './parcelMeasurements.js';

export const deliveryInput = z.object({
  merchantId: z.string().uuid(),
  items: z.array(z.object({
    variantId: z.string().uuid(),
    quantity: z.number().int().positive().max(999),
  })).min(1).max(50).refine(items => new Set(items.map(i => i.variantId)).size === items.length, 'Merge duplicate bag items.'),
  deliveryAddress: z.object({
    contactName: z.string().trim().min(2).max(120),
    contactPhone: z.string().trim().min(8).max(20),
    state: z.string().trim().min(2).max(60),
    lga: z.string().trim().min(2).max(60),
    streetAddress: z.string().trim().min(5).max(240),
    landmark: z.string().trim().max(240).optional(),
  }),
});

type Input = z.infer<typeof deliveryInput>;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type ParcelLine = {
  id: string; title: string; price: string; weight: string | null; dimensions: string;
  productId: string; categoryId: string; vatBps: number | null; pickup: number | null; pickupVersion: number | null; category: number | null; sla: string;
};

export async function parcelForQuote(exec: typeof db | Tx, input: Input) {
  const quantities = new Map(input.items.map(item => [item.variantId, item.quantity]));
  const lines = await exec.execute(sql`
    select v.id, p.title, p.id as "productId", p.category_id as "categoryId", tax.rate_bps as "vatBps", v.price_minor::text as price, p.weight_kg::text as weight,
      p.dimensions_cm as dimensions, pickup.address_code as pickup, pickup.version as "pickupVersion",
      coalesce(exact.provider_category_id, parent.provider_category_id) as category,
      m.fulfillment_sla as sla
    from product_variants v join products p on p.id=v.product_id
    join merchants m on m.id=p.merchant_id
    left join delivery_pickups pickup on pickup.merchant_id=m.id
    left join product_vat_rates tax on tax.product_id=p.id
    left join categories c on c.id=p.category_id
    left join delivery_package_categories exact on exact.category_id=c.id
    left join delivery_package_categories parent on parent.category_id=c.parent_id
    where m.id=${input.merchantId} and m.status='active' and m.registration_state='registered'
      and not m.vacation_mode and p.status='published'
      and ${inArray(sql`v.id`, [...quantities.keys()])}
    order by v.id`) as unknown as ParcelLine[];
  if (lines.length !== quantities.size) {
    throw errors.conflict('ITEM_UNAVAILABLE', 'One or more items in your bag are unavailable for checkout.');
  }
  if (!lines[0].pickup) {
    throw errors.conflict('DELIVERY_UNAVAILABLE', 'Pickup is unavailable for this bag.');
  }

  const category = lines[0].category;
  const dimension = { length: 0, width: 0, height: 0 };
  let subtotalMinor = 0;
  const items = lines.map(line => {
    const quantity = quantities.get(line.id)!;
    const packed = packedMeasurements(line.weight, line.dimensions);
    if (!category || line.category !== category || !packed.dimensionsCm || !packed.weightKg) {
      throw errors.conflict('PARCEL_UNAVAILABLE', 'Delivery is unavailable for this combination of items.');
    }
    // Stack the individual packed boxes on their widest face.
    const [length, width, height] = packed.dimensionsCm.sort((a, b) => b - a);
    dimension.length = Math.max(dimension.length, length);
    dimension.width = Math.max(dimension.width, width);
    dimension.height += height * quantity;
    subtotalMinor += Number(line.price) * quantity;
    return { name: line.title, description: line.title, unit_weight: line.weight, unit_amount: (Number(line.price) / 100).toFixed(2), quantity };
  });
  if (!Number.isSafeInteger(subtotalMinor)) throw errors.validation('Bag value exceeds the supported amount.');
  const rules = await applicableRules(exec, input.merchantId, lines.map(l => l.categoryId), lines.map(l => l.productId));
  const pricing = platformPricing(rules);
  const taxLines = lines.map(line => {
    const rule = listingPricing(rules, line.categoryId, line.productId, line.vatBps);
    return { ...rule, variantId: line.id, rate: rule.vatBps,
      amount: rule.vatBps === null ? null : includedVat(Number(line.price) * quantities.get(line.id)!, rule.vatBps) };
  });
  const inputHash = createHash('sha256').update(JSON.stringify([
    pricing, taxLines, input.merchantId, input.deliveryAddress, lines.map(line => [line, quantities.get(line.id)]),
  ])).digest('hex');
  const itemPrices = lines.map(line => ({ variantId: line.id, unitPriceMinor: Number(line.price) }));
  return { pricing, inputHash, taxLines, itemPrices, subtotalMinor, dimension, items, pickup: lines[0].pickup, category, sla: lines[0].sla };
}

const providerUnavailable = () => errors.unavailable('DELIVERY_PROVIDER_UNAVAILABLE', 'Delivery rates are temporarily unavailable. Please try again.');

async function providerPost<T>(path: string, body: unknown, schema: z.ZodType<T>) {
  const response = await fetch('https://api.shipbubble.com/v1/shipping/' + path, {
    method: 'POST', headers: { Authorization: 'Bearer ' + config.fulfilment.shipbubbleApiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
  }).catch(() => { throw providerUnavailable(); });
  if (response.status === 422 && path === 'address/validate') {
    throw errors.validation('Check the delivery address and recipient contact details.');
  }
  const result = await response.json().catch(() => null);
  const parsed = z.object({ status: z.literal('success'), data: schema }).safeParse(result);
  if (!response.ok || !parsed.success || !parsed.data.data) throw providerUnavailable();
  return parsed.data.data;
}

const pickupRate = z.object({
  courier_id: z.union([z.string().min(1), z.number().int()]), service_code: z.string().min(1),
  courier_name: z.string().min(1), currency: z.literal('NGN'), rate_card_currency: z.literal('NGN'),
  service_type: z.literal('pickup'), rate_card_amount: z.union([z.number(), z.string().regex(/^\d+(\.\d{1,2})?$/)]),
  delivery_eta: z.string().nullish(),
});

export async function quoteDelivery(input: Input, buyerId: string, email: string) {
  if (!config.fulfilment.shipbubbleApiKey) throw providerUnavailable();
  const parcel = await parcelForQuote(db, input);
  const pricing = parcel.pricing;
  const classified = parcel.taxLines.every(line => line.amount !== null) && pricing.deliveryVatBps !== null;
  if (config.paymentMode === 'paystack' && (!classified || !pricing.policyVersion ||
      pricing.platformCommissionBps === null || pricing.commissionVatBps === null)) throw pricingUnavailable();
  const address = input.deliveryAddress;
  const recipient = await providerPost('address/validate', {
    name: address.contactName, phone: address.contactPhone, email,
    address: [address.streetAddress, address.landmark, address.lga, address.state, 'Nigeria'].filter(Boolean).join(', '),
  }, z.object({ country_code: z.string(), address_code: z.number().int().positive() }));
  if (recipient.country_code !== 'NG') {
    throw errors.validation('Please select a valid Nigerian delivery address.');
  }
  const lagos = new Date(Date.now() + 3600000);
  const days = parcel.sla === '48_hours' ? 2 : parcel.sla === 'next_day' || lagos.getUTCHours() >= 18 ? 1 : 0;
  lagos.setUTCDate(lagos.getUTCDate() + days);
  const pickupDate = lagos.toISOString().slice(0, 10);
  const data = await providerPost('fetch_rates', {
    sender_address_code: parcel.pickup, reciever_address_code: recipient.address_code,
    category_id: parcel.category, service_type: 'pickup', pickup_date: pickupDate,
    package_items: parcel.items, package_dimension: parcel.dimension,
  }, z.object({ couriers: z.array(z.unknown()), request_token: z.string().optional() }));
  const rates = data.couriers.flatMap((entry: unknown) => {
    const parsed = pickupRate.safeParse(entry);
    if (!parsed.success) return [];
    const feeMinor = Math.round(Number(parsed.data.rate_card_amount) * 100);
    return Number.isSafeInteger(feeMinor) && feeMinor >= 0 ? [{ ...parsed.data, feeMinor }] : [];
  }) as (z.infer<typeof pickupRate> & { feeMinor: number })[];
  const rate = rates.sort((a, b) => a.feeMinor - b.feeMinor)[0];
  if (!rate) throw errors.conflict('DELIVERY_UNAVAILABLE', 'No doorstep delivery is available for this parcel and address.');
  if (typeof data.request_token !== 'string' || !data.request_token) throw providerUnavailable();
  if (!Number.isSafeInteger(parcel.subtotalMinor + rate.feeMinor)) throw errors.validation('Order value exceeds the supported amount.');
  const [quote] = await db.insert(deliveryQuotes).values({
    buyerId, inputHash: parcel.inputHash, subtotalMinor: parcel.subtotalMinor, feeMinor: rate.feeMinor,
    requestToken: data.request_token, courierId: String(rate.courier_id), serviceCode: rate.service_code,
    courierName: rate.courier_name, deliveryEta: rate.delivery_eta, expiresAt: new Date(Date.now() + 15 * 60000),
  }).returning({ id: deliveryQuotes.id, expiresAt: deliveryQuotes.expiresAt });
  const includedVatMinor = classified && pricing.policyVersion
    ? parcel.taxLines.reduce((sum, line) => sum + line.amount!, includedVat(rate.feeMinor, pricing.deliveryVatBps!))
    : null;
  return { ...quote, includedVatMinor, itemPrices: parcel.itemPrices, subtotalMinor: parcel.subtotalMinor, feeMinor: rate.feeMinor, currency: 'NGN',
    courierName: rate.courier_name, pickupDate, deliveryEta: rate.delivery_eta ?? null };
}
