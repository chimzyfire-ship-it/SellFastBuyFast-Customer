import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { isolatedDatabase } from './isolatedDatabase.js';

test('December upgrade keeps older moderation and refund records and protects the new tables', async t => {
  const defer = new Set([
    '20261214000002_product_watches.sql',
    '20261218000001_listing_withdrawal_log.sql',
    '20261219000001_settlement.sql',
  ]);
  const { pg } = await isolatedDatabase({defer});
  t.after(() => pg.close());
  await pg.exec(`
    insert into auth.users(id,email) values(gen_random_uuid(),'test@example.invalid');
    insert into merchants(slug,business_name,contact_email,contact_phone,state,lga,address,status,registration_state)
      values('fixture','Fixture','vendor@example.invalid','08000000000','Lagos','Ikeja','Test','active','registered');
    insert into products(merchant_id,title,slug,base_price_minor,status)
      select id,'Fixture','fixture',10000,'published' from merchants;
    insert into product_moderation_logs(product_id,action)
      select id,unnest(array['published','submitted','rejected','reapproval_required']) from products;
    insert into orders(order_number,buyer_id,merchant_id,delivery_address,subtotal_minor,total_amount_minor,status)
      select 'fixture',p.id,m.id,'{}',10000,10000,'delivered' from profiles p cross join merchants m;
    insert into return_requests(order_id,buyer_id,merchant_id,reason)
      select id,buyer_id,merchant_id,'Test return' from orders;
    insert into admin_refund_reviews(order_id,return_id,amount_minor,reason)
      select order_id,id,10000,'Test' from return_requests;
  `);
  for (const file of defer) {
    const migration = path.resolve(__dirname, '../../../../../supabase/migrations', file);
    await pg.exec(await readFile(migration, 'utf8'));
  }
  await pg.exec("insert into product_moderation_logs(product_id,action) select id,'withdrawn' from products");
  assert.deepEqual((await pg.query('select count(*)::int n from product_moderation_logs')).rows, [{n:5}]);
  assert.deepEqual((await pg.query('select cancellation,amount_minor::int amount from admin_refund_reviews')).rows,
    [{cancellation:false,amount:10000}]);
  await assert.rejects(pg.exec('update admin_refund_reviews set cancellation=true'), /refund_origin/);
  const permissions = await pg.query(`
    select relrowsecurity, has_table_privilege('anon',oid,'SELECT') as guest,
      has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE') as buyer
    from pg_class where relnamespace='public'::regnamespace and relname in
      ('product_watches','shipbubble_bookings','merchant_agreements')
  `);
  assert.deepEqual(permissions.rows, Array(3).fill({relrowsecurity:true, guest:false, buyer:false}));
});
