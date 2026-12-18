// Standalone process. Never mounted in the deployed API or the normal local portals.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import express from 'express';
import cors from 'cors';
import 'tsx';

const apiUrl = 'http://localhost:4180';
const supabaseUrl = 'http://localhost:4181';
const supabaseAnonKey = 'local-checkout-only';
const web = resolve('tmp/checkout-dev/web');
execFileSync(process.execPath, ['node_modules/expo/bin/cli', 'export', '--platform', 'web', '--output-dir', web], {
  stdio: 'inherit',
  env: { PATH: process.env.PATH, HOME: process.env.HOME, EXPO_NO_DOTENV: '1', EXPO_OFFLINE: '1',
    EXPO_PUBLIC_CHECKOUT_SANDBOX: 'true', EXPO_PUBLIC_PAYMENT_MODE: 'paystack',
    EXPO_PUBLIC_API_URL: apiUrl, EXPO_PUBLIC_SUPABASE_URL: supabaseUrl, EXPO_PUBLIC_SUPABASE_ANON_KEY: supabaseAnonKey },
});

// Override connection settings before the Core API reads dotenv. Even a query
// outside the request's in-memory transaction cannot fall back to a real DB.
Object.assign(process.env, {
  NODE_ENV: 'development', DATABASE_URL: 'postgres://invalid:invalid@127.0.0.1:1/unused',
  SUPABASE_URL: supabaseUrl, SUPABASE_SERVICE_ROLE_KEY: 'local-only', SUPABASE_ANON_KEY: supabaseAnonKey,
  ADMIN_FINANCE_ENABLED: 'false', ADMIN_REQUIRE_MFA: 'false', ADMIN_CURSOR_SECRET: randomUUID(),
  ADMIN_SMTP_URL: '', OPERATIONS_RUNNER_SECRET: '', LOGISTICS_WEBHOOK_SECRETS: '',
  PAYMENT_MODE: 'paystack', PAYSTACK_SECRET_KEY: randomUUID(), PAYSTACK_BASE_URL: 'http://127.0.0.1:1',
  SHIPBUBBLE_API_KEY: 'local-only', PLATFORM_COMMISSION_BPS: '500', DELIVERY_INCLUDED_VAT_BPS: '0',
  COMMISSION_INCLUDED_VAT_BPS: '750', PRICING_POLICY_VERSION: 'local-test',
});
const { isolatedDatabase } = await import('../src/modules/operations/isolatedDatabase.ts');
const { pg, database } = await isolatedDatabase();
const { withDatabase } = await import('../src/db/client.ts');
const { PaystackClient } = await import('../src/lib/paystack.ts');
const { createApp } = await import('../src/app.ts');

const users = ['buyer', 'vendor', 'admin'].map(role => ({
  id: randomUUID(), email: role + '@example.test', email_confirmed_at: new Date().toISOString(),
  aud: 'authenticated', role: 'authenticated', user_metadata: { full_name: 'Test ' + role }, app_metadata: {},
}));
for (const user of users) await pg.query('insert into auth.users(id,email) values($1,$2)', [user.id,user.email]);
const merchant = randomUUID(), product = randomUUID(), variant = randomUUID();
await pg.exec(`
  insert into user_roles(user_id,role) values('${users[2].id}','operations_admin');
  insert into merchants(id,slug,business_name,contact_email,contact_phone,state,lga,address,status,registration_state)
    values('${merchant}','test-shop','Test Shop','vendor@example.test','08000000000','Lagos','Ikeja','Test address','active','registered');
  insert into merchant_members(merchant_id,user_id,role) values('${merchant}','${users[1].id}','owner');
  insert into products(id,merchant_id,title,slug,base_price_minor,status,category_id,weight_kg,dimensions_cm)
    select '${product}','${merchant}','Test cotton dress','test-dress',1250000,'published',id,0.4,'20 × 10 × 4' from categories where slug='dresses';
  insert into product_variants(id,product_id,sku,title,price_minor) values('${variant}','${product}','TEST-DRESS','Standard',1250000);
  insert into inventory_levels(variant_id,available_quantity,reserved_quantity) values('${variant}',10,0);
  insert into delivery_pickups(merchant_id,address_code) values('${merchant}',123);
  insert into delivery_package_categories select id,789 from categories where slug='fashion';
  insert into product_vat_rates values('${product}',750);
`);

// The simulated provider only confirms references initialized by this process.
const payments = new Map();
PaystackClient.initializeTransaction = async ({ reference, amountMinor, currency = 'NGN' }) => {
  payments.set(reference, { status: 'success', amountMinor, currency, raw: { simulated: true } });
  return { reference, authorizationUrl: null, accessCode: 'test' };
};
PaystackClient.verifyTransaction = async reference => {
  if (!payments.has(reference)) throw Error('Unknown test payment');
  return payments.get(reference);
};

const localFetch = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const url = new URL(input.url ?? input);
  if (url.origin === supabaseUrl) return localFetch(input, { ...options, redirect: 'error' });
  if (url.href === 'https://api.shipbubble.com/v1/shipping/address/validate')
    return Response.json({ status: 'success', data: { country_code: 'NG', address_code: 456 } });
  if (url.href === 'https://api.shipbubble.com/v1/shipping/fetch_rates')
    return Response.json({ status: 'success', data: { request_token: randomUUID(), couriers: [{
      courier_id: 'local', courier_name: 'Simulated delivery', service_code: 'standard', service_type: 'pickup',
      currency: 'NGN', rate_card_currency: 'NGN', rate_card_amount: 4500,
    }] } });
  throw Error('External requests are disabled in the checkout sandbox');
};

const origins = [4182, 4183, 4184].map(port => 'http://localhost:' + port);
function serve(port) {
  const server = express();
  server.use((req, res, next) => {
    if (req.hostname !== 'localhost' || (req.headers.origin && !origins.includes(req.headers.origin)))
      return res.sendStatus(403);
    next();
  });
  server.listen(port, '127.0.0.1');
  return server;
}
const auth = serve(4181);
auth.use(cors({ origin: origins }), express.json());
const sessions = new Map();
const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
auth.post('/auth/v1/token', (req, res) => {
  const user = users.find(u => u.email === req.body.email);
  if (!user || req.body.password !== 'LocalTest123!') return res.status(400).json({ message: 'Use a local test account' });
  const iat = Math.floor(Date.now() / 1000);
  const claims = { sub: user.id, aal: 'aal2', iat, exp: iat + 86400, role: user.role };
  const token = [encode({ alg: 'HS256', typ: 'JWT' }), encode(claims), randomUUID()].join('.');
  sessions.set(token, { user, expires: claims.exp });
  res.json({ user, access_token: token, refresh_token: randomUUID(), token_type: 'bearer', expires_in: 86400 });
});
auth.get('/auth/v1/user', (req, res) => {
  const session = sessions.get(req.headers.authorization?.slice(7));
  if (session?.expires > Date.now() / 1000) return res.json(session.user);
  res.status(401).json({ message: 'Sign in to the local test workspace again.' });
});
auth.post('/auth/v1/logout', (req, res) => {
  sessions.delete(req.headers.authorization?.slice(7));
  res.sendStatus(204);
});

const api = serve(4180);
api.use((_req, _res, next) => withDatabase(database, next));
api.use(createApp());
const data = { apiUrl, supabaseUrl, supabaseAnonKey };
for (const [index, folder] of [web, 'vendor-portal', 'admin-portal'].entries()) {
  const portal = serve(4182 + index);
  portal.get('/api/runtime-config', (_, res) => res.json({ success: true, data }));
  portal.get('/config.js', (_, res) => res.type('js').send('window.SFBF_VENDOR_CONFIG = ' + JSON.stringify(data)));
  const html = await readFile(resolve(folder, 'index.html'), 'utf8');
  portal.get(['/', '/index.html'], (_, res) => res.set('Cache-Control', 'no-store').type('html').send(html.replace('</body>',
    '<div style="position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:99999;pointer-events:none;background:#ffda73;color:#132920;font:11px sans-serif;padding:2px 8px">LOCAL TEST · NO REAL MONEY</div></body>')));
  portal.use(express.static(resolve(folder), { cacheControl: false }));
  console.log(origins[index], users[index].email);
}
console.log('Test password LocalTest123! • Ctrl+C discards all sandbox records.');
