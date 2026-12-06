import test from 'node:test';
import assert from 'node:assert/strict';
import { createShoppingStorage } from '../src/services/shoppingStorage.js';
import { orderDocument, documentHtml } from '../src/services/orderDocument.js';

test('rapid owner changes, restart and a failed device write preserve the correct bags', async () => {
  const disk = new Map();
  let fail = false;
  const adapter = {
    async getItem(key) { return disk.get(key) ?? null; },
    async setItem(key, value) {
      if (fail) throw Error('Full device');
      disk.set(key, value);
    },
  };
  const store = createShoppingStorage(adapter);
  const snapshot = id => ({ cart: [{ product: { id }, quantity: 2 }], savedProducts: [{ id }],
    addresses: [{ id: 'home-' + id }], selectedAddressId: 'home-' + id });
  const save = store.save('A', snapshot('shirt'));
  assert.equal(await store.load('B'), null);
  await save;
  await store.save('B', snapshot('coat'));
  fail = true;
  await assert.rejects(store.save('A', snapshot('shoes')));
  assert.deepEqual(await store.load('A'), snapshot('shirt'));
  fail = false;
  await store.save('A', snapshot('shoes'));
  const restart = createShoppingStorage(adapter);
  assert.deepEqual(await restart.load('B'), snapshot('coat'));
  assert.deepEqual(await restart.load('A'), snapshot('shoes'));
});

test('PDF and modal use the saved order amounts and verified reference', () => {
  const order = { id: 'id', orderNumber: 'order', merchantName: 'Ada & Co', items: [
    { name: '<Shirt>', quantity: 2, unitPriceMinor: 537500, lineTotalMinor: 1075000 },
  ], subtotalMinor: 1075000, deliveryFeeMinor: 300000, totalAmountMinor: 1375000 };
  const legacy = orderDocument(order);
  assert.equal(legacy.title, 'Order summary');
  assert.ok(!legacy.amounts.some(([k]) => k.includes('VAT')));
  const paid = orderDocument({ ...order, includedVatMinor: 75000, paymentReference: 'provider-ref' });
  assert.equal(paid.title, 'Payment receipt');
  assert.deepEqual(paid.items[0], { name: '<Shirt>', detail: '2 × ₦5,375', amount: '₦10,750' });
  assert.deepEqual(paid.amounts.slice(-2), [['VAT included in total', '₦750'], ['Order total', '₦13,750']]);
  const html = documentHtml(paid);
  for (const value of ['provider-ref', '&lt;Shirt&gt;', 'Ada &amp; Co', '₦13,750']) assert.ok(html.includes(value));
});
