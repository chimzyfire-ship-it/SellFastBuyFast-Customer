import test from 'node:test';
import assert from 'node:assert/strict';
import { shelfLayout } from '../src/components/productLayout.js';

test('shelves fit whole cards and snap to the final item without clipping', () => {
  for (const width of [320, 375, 390, 428, 768]) {
    const { columns, cardWidth, step } = shelfLayout(width, 8, 1);
    assert.equal(columns * cardWidth + (columns - 1) * 12, width - 32);
    assert.equal(7 * step + cardWidth - (8 - columns) * step, width - 32);
  }
  assert.equal(shelfLayout(428, 8, 1).columns, 2);
  assert.equal(shelfLayout(375, 8, 1.5).columns, 1);
  assert.equal(shelfLayout(390, 1, 1).cardWidth, 358);
});
