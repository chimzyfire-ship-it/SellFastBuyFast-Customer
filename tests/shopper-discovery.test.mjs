import test from 'node:test';
import assert from 'node:assert/strict';
import { createSync, recentSearch, restoreShopping, snapshotOf } from '../src/services/shopperState.js';
import { recommend, purchaseIds } from '../src/services/recommendations.js';

const product = { id: 'a', name: 'Phone', category: 'tech', inStock: true, priceMinor: 2400,
  merchant: 'Test', merchantId: 'store', defaultVariantId: 'v', variants: [{id:'v',availableQuantity:2}] };
const data = {cart:[{product, quantity:1}], savedProducts:[product], recentlyViewed:[product],
  addresses:[], selectedAddressId:null, searches:['phone']};

test('account selections rehydrate with live availability while retaining the last agreed price', () => {
  const snapshot = snapshotOf(data);
  const restored = restoreShopping(snapshot, [{...product, priceMinor:3000}]);
  assert.equal(restored.cart[0].product.priceMinor, 2400);
  assert.equal(restored.savedProducts[0].priceMinor, 3000);
  assert.equal(restoreShopping(snapshot, []).cart[0].product.inStock, false);
  assert.deepEqual(recentSearch(['Phones','tablet'],' phones '), ['phones','tablet']);
});

test('recommendations exclude seen items, unavailable stores and demo purchases', () => {
  const next = {...product,id:'next'};
  assert.deepEqual(recommend([product,next,{...product,id:'away',merchantVacationMode:true}], [product], [], []), [next]);
  assert.deepEqual(purchaseIds([{apiStatus:'demo',items:[{productId:'a'}]}]), []);
});

test('queued saves use the acknowledged revision and never silently overwrite a conflict', async () => {
  const calls = [], status = [];
  const session = createSync({revision:0, saveLocal:async () => {}, notify:s=>status.push(s),
    saveRemote: async (revision, snapshot) => {
      calls.push([revision,snapshot.searches]);
      if (revision) throw Object.assign(new Error('changed'),{status:409});
      return {revision:1};
    }});
  session.update(data, true);
  session.update({...data, searches:[]}, true);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls, [[0,['phone']],[1,[]]]);
  assert.equal(status.at(-1),'conflict');
  session.stop();
  await session.retry();
  assert.equal(calls.length,2);
});
