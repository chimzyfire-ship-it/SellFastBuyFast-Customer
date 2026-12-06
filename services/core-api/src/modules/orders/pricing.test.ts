import test from 'node:test';
import assert from 'node:assert/strict';
import { commission, includedVat } from './pricing.js';

test('inclusive and zero-rated lines, kobo rounding and large integer amounts', () => {
  assert.equal(includedVat(1_075_000, 750), 75_000);
  assert.equal(includedVat(1_075_000, 0), 0);
  assert.equal(includedVat(1, 10_000), 1);
  assert.equal(commission(10, 500), 1);
  assert.equal(commission(Number.MAX_SAFE_INTEGER, 10_000), Number.MAX_SAFE_INTEGER);
});
