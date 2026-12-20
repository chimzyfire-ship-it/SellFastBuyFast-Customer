import { spawnSync } from 'node:child_process';
import { migrationStatus, migrationTarget, root, verifyMigrations } from './migration-status.mjs';

const args = process.argv.slice(2);
if (args.some(arg => !['--check','--dry-run','--apply','--include-all'].includes(arg)) ||
    args.filter(arg => arg !== '--include-all').length > 1)
  throw Error('Choose --check, --dry-run or --apply. Use --include-all only for reviewed older versions.');

const target = migrationTarget();
function push(dryRun) {
  const flags = ['db','push','--remote','--skip-vault',dryRun ? '--dry-run' : '--yes'];
  if (args.includes('--include-all')) flags.push('--include-all');
  const result = spawnSync('supabase',flags,{
    cwd:root,stdio:'inherit',
    env:{...process.env,SUPABASE_DB_PASSWORD:decodeURIComponent(target.password)}
  });
  if (result.status !== 0) throw Error('Supabase migration command failed. Inspect the preview and target.');
}

if (args.includes('--check')) {
  await verifyMigrations();
} else {
  const {pending} = await migrationStatus(target);
  for (const migration of pending) console.log('Pending',migration);
  push(true);
  if (args.includes('--apply')) {
    if (pending.length) push(false);
    await verifyMigrations();
    push(true);
  }
}
