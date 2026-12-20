import test from 'node:test';
import assert from 'node:assert/strict';
import { mobileNumber } from '../src/services/phoneAuth.js';
import { availablePage } from '../src/services/recommendations.js';

test('Nigerian sign-in numbers normalize to one identity', () => {
  for (const phone of ['0800 000 0000','+2348000000000','2348000000000']) {
    assert.equal(mobileNumber(phone),'+2348000000000');
  }
  for (const phone of ['+15550000000','0800','not-a-number']) assert.equal(mobileNumber(phone),null);
});

test('recommendations skip unavailable inventory and stop on repeated cursors',async()=>{
  const first={items:[{inStock:false},{inStock:true,merchantVacationMode:true}],nextCursor:'p2'};
  const available={inStock:true};
  const page=await availablePage(first,async()=>({items:[available],nextCursor:'p3'}),x=>x);
  assert.deepEqual(page,{items:[available],nextCursor:'p3'});
  assert.deepEqual(await availablePage(first,async()=>first,x=>x),{items:[],nextCursor:null});
});
