import type { Request } from 'express';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { errors } from '../../lib/errors.js';
import { PaystackClient } from '../../lib/paystack.js';

export async function requireOwner(
  req: Request,
  merchantId: string,
  tx?: Parameters<Parameters<typeof db.transaction>[0]>[0],
) {
  if (req.user!.merchantRoles[merchantId] !== 'owner') throw errors.forbidden();
  const [owner] = await (tx ?? db)
    .execute(sql`select m.id from merchants m join merchant_members mm on mm.merchant_id=m.id
    where m.id=${merchantId} and mm.user_id=${req.user!.id} and mm.role='owner'
      and m.status='active' and m.registration_state='registered' ${tx ? sql`for update of m,mm` : sql``}`);
  if (!owner) throw errors.forbidden('Only an approved store owner can manage payouts.');
}

export const bankInput = z
  .object({
    number: z.string().regex(/^\d{10}$/),
    code: z.string().regex(/^\d{3,9}$/),
    confirmedName: z.string().trim().min(1).max(200).optional(),
  })
  .strict();

export async function banks() {
  const rows = z
    .array(z.object({ name: z.string(), code: z.string(), active: z.boolean(), currency: z.string() }))
    .parse(await PaystackClient.listBanks());
  return rows
    .filter((b) => b.active && b.currency === 'NGN' && /^\d{3,9}$/.test(b.code))
    .map(({ name, code }) => ({ name, code }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function verifyBank(req: Request) {
  const merchantId = z.string().uuid().parse(req.params.merchantId);
  await requireOwner(req, merchantId);
  const { number, code, confirmedName } = bankInput.parse(req.body);
  const bank = (await banks()).find((b) => b.code === code);
  if (!bank) throw errors.validation('Choose an available bank.');
  const resolved = z
    .object({ account_number: z.literal(number), account_name: z.string().trim().min(1).max(200) })
    .safeParse(await PaystackClient.resolveBank(number, code));
  if (!resolved.success) throw errors.validation('Unable to verify this account.');
  const name = resolved.data.account_name;
  if (!confirmedName) return { name, last4: number.slice(-4) };
  if (confirmedName !== name) throw errors.conflict('NAME_CHANGED', 'Check the account holder again.');
  const recipient = z
    .object({
      recipient_code: z.string().startsWith('RCP_'),
      active: z.literal(true),
      currency: z.literal('NGN'),
      details: z.object({ account_number: z.literal(number), bank_code: z.literal(code) }),
    })
    .safeParse(await PaystackClient.createRecipient(number, code, name));
  if (!recipient.success) throw errors.validation('The recipient did not match the verified account.');
  // Keep only the last four digits. Transfers use the provider recipient code.
  return db.transaction(async (tx) => {
    await requireOwner(req, merchantId, tx);
    const [existing] =
      await tx.execute(sql`select id from merchant_bank_accounts where merchant_id=${merchantId}
      and is_primary and is_verified and paystack_recipient_code=${recipient.data.recipient_code}`);
    if (existing) return { id: existing.id };
    await tx.execute(
      sql`update merchant_bank_accounts set is_primary=false where merchant_id=${merchantId} and is_primary`,
    );
    const [row] =
      await tx.execute(sql`insert into merchant_bank_accounts(merchant_id,bank_name,bank_code,account_number,
      account_name,paystack_recipient_code,is_verified) values(${merchantId},${bank.name},${code},${number.slice(-4)},
      ${name},${recipient.data.recipient_code},true) returning id`);
    await tx.execute(sql`insert into audit_events(actor_id,action,resource_type,resource_id)
      values(${req.user!.id},'payout.bank_verified','merchant',${merchantId})`);
    return { id: row.id };
  });
}
