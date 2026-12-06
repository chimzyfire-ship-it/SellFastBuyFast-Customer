import { readFile, stat } from 'node:fs/promises';
import { closeDatabase } from '../dist/db/client.js';
import { reconcileCosts, statementRows } from '../dist/modules/orders/reconcileCosts.js';

const [from, until, file] = process.argv.slice(2);
try {
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value).toISOString().slice(0, 10) === value;
  const days = (Date.parse(until) - Date.parse(from)) / 86400000;
  if (!file || !validDate(from) || !validDate(until) || !(days > 0 && days <= 31)) {
    throw new Error('Supply the first and exclusive end dates (YYYY-MM-DD, UTC, up to 31 days) and the statement JSON path.');
  }
  if ((await stat(file)).size > 16 * 1024 * 1024) throw new Error('Split the statement into smaller date ranges.');
  const input = statementRows.parse(JSON.parse(await readFile(file, 'utf8')));
  const rows = await reconcileCosts(from + 'T00:00:00Z', until + 'T00:00:00Z', input);
  process.stdout.write(JSON.stringify(rows, null, 2) + '\n');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
