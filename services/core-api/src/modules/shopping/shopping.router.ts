import { Router } from 'express';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { errors, sendError } from '../../lib/errors.js';
import { requireAuth } from '../../middleware/auth.js';

export const shoppingRouter = Router();
shoppingRouter.use(requireAuth);

const id = z.string().uuid();
const addressId = z.string().min(1).max(80);
const short = z.string().max(160);
const address = z.object({
  id: addressId, title: short, recipient: short, phone: z.string().max(32),
  state: short, city: short, street: z.string().max(500), landmark: z.string().max(500).optional(),
  isDefault: z.boolean(),
}).strict();
const line = z.object({
  productId: id, variantId: id, quantity: z.number().int().positive().max(999),
  // Preserve the previously seen price so checkout can ask for confirmation on changes.
  priceMinor: z.number().int().nonnegative().safe(),
  name: z.string().max(300), merchantId: id, merchant: short,
  color: short.nullish(), size: short.nullish(),
}).strict();
const snapshotSchema = z.object({
  cart: z.array(line).max(100),
  saved: z.array(id).max(500),
  addresses: z.array(address).max(100),
  selectedAddressId: addressId.nullable(),
  recent: z.array(id).max(20),
  searches: z.array(z.string().trim().min(1).max(120)).max(8),
}).strict().refine(s =>
  new Set(s.cart.map(item => item.merchantId)).size <= 1 &&
  new Set(s.cart.map(item => item.variantId)).size === s.cart.length &&
  new Set(s.addresses.map(a => a.id)).size === s.addresses.length &&
  s.addresses.filter(a => a.isDefault).length <= 1 &&
  (!s.selectedAddressId || s.addresses.some(a => a.id === s.selectedAddressId)),
  'Check the items and selected address.');
const writeSchema = z.object({
  revision: z.number().int().min(0).max(2147483646),
  snapshot: snapshotSchema,
}).strict();

shoppingRouter.get('/me', async (req, res) => {
  try {
    const [row] = await db.execute(sql`select revision, snapshot from shopper_state where buyer_id = ${req.user!.id}`);
    res.json({ success: true, data: row ?? { revision: 0, snapshot: null } });
  } catch (error) { sendError(res, error); }
});

shoppingRouter.put('/me', async (req, res) => {
  try {
    const { revision, snapshot } = writeSchema.parse(req.body);
    const buyer = req.user!.id;
    const data = JSON.stringify(snapshot);
    const [saved] = revision === 0
      ? await db.execute(sql`insert into shopper_state(buyer_id, revision, snapshot)
          values (${buyer}, 1, ${data}::jsonb) on conflict do nothing returning revision`)
      : await db.execute(sql`update shopper_state set snapshot = ${data}::jsonb,
          revision = revision + 1, updated_at = now()
          where buyer_id = ${buyer} and revision = ${revision} returning revision`);
    // Replaying the same save after a lost response is safe.
    const result = saved ?? (await db.execute(sql`select revision from shopper_state
      where buyer_id = ${buyer} and snapshot = ${data}::jsonb`))[0];
    if (!result) throw errors.conflict('SHOPPING_CHANGED', 'Shopping changed on another device.');
    res.json({ success: true, data: result });
  } catch (error) { sendError(res, error); }
});
