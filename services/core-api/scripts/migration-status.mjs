import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import dotenv from 'dotenv';
import postgres from 'postgres';

export const root = fileURLToPath(new URL('../../../', import.meta.url));

// Match the operations launcher when the development .env still has an old password.
// A linked worktree may supply DATABASE_URL through the environment instead.
export function migrationTarget() {
  const local = file => {
    const full = join(root, file);
    return existsSync(full) ? dotenv.parse(readFileSync(full)) : {};
  };
  const settings = {...local('.env'), ...local('.operations.secrets.local'), ...process.env};
  const linked = join(root, 'supabase/.temp/project-ref');
  if (!existsSync(linked)) throw Error('Link the intended Supabase project before checking a release.');
  const ref = readFileSync(linked, 'utf8').trim();
  if (!ref || (settings.SUPABASE_PROJECT_REF && settings.SUPABASE_PROJECT_REF !== ref))
    throw Error('Configured Supabase project differs from the linked target.');
  let url;
  try { url = new URL(settings.DATABASE_URL); } catch {
    throw Error('A server-side DATABASE_URL is required to verify migration history.');
  }
  const pool = url.hostname.endsWith('.pooler.supabase.com') && url.username === 'postgres.' + ref;
  const direct = url.hostname === 'db.' + ref + '.supabase.co' && url.username === 'postgres';
  if ((!pool && !direct) || !['postgres:', 'postgresql:'].includes(url.protocol) || !url.password ||
      !['/', '/postgres'].includes(url.pathname))
    throw Error('Database connection must match the linked Supabase project.');
  return url;
}

export function compareHistory(files, records) {
  const local = new Map();
  for (const file of files) {
    const match = /^(\d{14})_(.+)\.sql$/.exec(file);
    if (!match || local.has(match[1])) throw Error('Invalid or duplicate local migration version in ' + file);
    local.set(match[1], match[2]);
  }
  if (!local.size) throw Error('No migrations found for this release.');
  const applied = new Set();
  for (const {version,name} of records) {
    if (local.get(version) !== name || applied.has(version))
      throw Error('Unexpected or renamed remote migration ' + version + '. Reconcile history before deploying.');
    applied.add(version);
  }
  return files.filter(file => !applied.has(file.split('_')[0]));
}

export async function migrationStatus(target = migrationTarget()) {
  const files = readdirSync(join(root, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort();
  const sql = postgres(target.href, {max:1, prepare:false, ssl:'require', connect_timeout:15});
  try {
    const records = await sql`select version,name from supabase_migrations.schema_migrations order by version`
      .catch(() => { throw Error('Could not verify Supabase migration history. Check the linked project and database credentials.'); });
    const pending = compareHistory(files, records);
    return {count:files.length,pending};
  } finally {
    await sql.end();
  }
}

export async function verifyMigrations() {
  const {count,pending} = await migrationStatus();
  if (pending.length) throw Error('Release blocked by pending migrations: ' + pending.join(', '));
  console.log('PASS Supabase history matches all ' + count + ' migration versions and names.');
}
