import test from 'node:test';
import assert from 'node:assert/strict';
import { compareHistory } from '../services/core-api/scripts/migration-status.mjs';

const files = ['20261214000002_watches.sql','20261219000001_settlement.sql'];
const records = [{version:'20261214000002',name:'watches'},{version:'20261219000001',name:'settlement'}];
test('a recent migration cannot hide a missing earlier version', () => {
  assert.deepEqual(compareHistory(files,records.slice(1)),[files[0]]);
  assert.deepEqual(compareHistory(files,records),[]);
});
test('unexpected remote versions, name drift and duplicate timestamps block release', () => {
  assert.throws(()=>compareHistory(files.slice(1),records),/Unexpected/);
  assert.throws(()=>compareHistory(files,[{...records[0],name:'different'}]),/renamed/);
  assert.throws(()=>compareHistory([...files, '20261219000001_other.sql'],records),/duplicate/);
});
