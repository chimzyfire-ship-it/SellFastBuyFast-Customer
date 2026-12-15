// Run from the repository root with npm run portals. Uses the configured database.
import express from 'express';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import 'tsx';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const secrets = resolve(root, '.operations.secrets.local');
if (existsSync(secrets)) loadEnvFile(secrets);
process.env.PAYMENT_MODE = 'mock';
process.env.ADMIN_FINANCE_ENABLED = 'false';
const { createApp } = await import('../src/app.ts');
const { config, validateRuntimeConfig } = await import('../src/lib/config.ts');
validateRuntimeConfig();
const publicConfig = {
  apiUrl: 'http://localhost:4000',
  supabaseUrl: config.supabaseUrl,
  supabaseAnonKey: config.supabaseAnonKey,
};
if (!publicConfig.supabaseAnonKey || publicConfig.supabaseAnonKey === config.supabaseServiceRoleKey)
  throw new Error('Configure SUPABASE_ANON_KEY before starting the portals.');

function listen(app, port) {
  const server = express();
  server.use((req, res, next) => {
    if (!['localhost', '127.0.0.1'].includes(req.hostname) ||
        (req.headers.origin && !['http://localhost:4173', 'http://localhost:4174'].includes(req.headers.origin)))
      return res.sendStatus(403);
    next();
  });
  server.use(app);
  server.listen(port, '127.0.0.1');
}
listen(createApp(), 4000);
for (const [name, port] of [['vendor', 4173], ['admin', 4174]]) {
  const portal = express();
  portal.get('/api/runtime-config', (_, res) => res.json({ success: true, data: publicConfig }));
  portal.get('/config.js', (_, res) => res.type('js').send(
    'window.SFBF_VENDOR_CONFIG = ' + JSON.stringify(publicConfig) + ';'
  ));
  portal.use(express.static(resolve(root, name + '-portal'), { cacheControl: false }));
  listen(portal, port);
  console.log(name, 'http://localhost:' + port);
}
