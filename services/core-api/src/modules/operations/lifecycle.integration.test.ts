import { processShipment } from '../fulfilment/shipbubble.js';
import { processPayoutOutbox } from '../../workers/workers.js';
import { processRefund } from '../payments/refunds.js';
import { isolatedDatabase } from "./isolatedDatabase.js";
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import express from "express";
import { sql } from "drizzle-orm";
import { db, withDatabase, Database, closeDatabase } from "../../db/client.js";
import { createApp } from "../../app.js";
import { supabaseAdmin } from "../../lib/supabase.js";
import { PaystackClient } from "../../lib/paystack.js";
import { reconcileCosts } from '../orders/reconcileCosts.js';
import { completeDeliveredOrder } from '../fulfilment/fulfilment.service.js';
import { config } from "../../lib/config.js";
import { query } from "../admin/admin.store.js";
import {
  releaseExpiredReservations,
  completeEligibleOrders,
} from "../../workers/workers.js";
import { leasedJob, validRunnerSecret } from "./runtime.js";
const id = () => crypto.randomUUID();
test("Non-payment purchase lifecycle through real SQL and HTTP", async (t) => {
  const { pg, database, existingFashion } = await isolatedDatabase();
  t.after(async () => {
    await pg.close();
    await closeDatabase();
  });
  await t.test('Taxonomy seed attaches dresses to the existing Fashion category', async () => {
    const result = await pg.query('select parent_id from categories where slug = $1', ['dresses']);
    assert.deepEqual(result.rows, [{ parent_id: existingFashion }]);
  });
  await withDatabase(database, async () => {
    config.admin.cursorSecret = "isolated-test-cursor-secret-at-least32";
    config.admin.requireMfa = true;
    config.admin.financeEnabled = false;
    config.paymentMode = "mock";
    config.fulfilment.logisticsWebhookSecrets = {
      "test-carrier": "isolated-carrier-key",
      "wrong-carrier": "isolated-wrong-key",
    };
    config.operationsSecret = "isolated-runner-key-at-least-32-characters";
    const buyer = id(),
      merchantUser = id(),
      outsider = id(),
      ops = id(),
      moderator = id(),
      merchant = id(),
      product = id(),
      variant = id();
    for (const user of [buyer, merchantUser, outsider, ops, moderator])
      await db.execute(
        sql`insert into auth.users(id,email) values(${user},${user + "@example.invalid"})`,
      );
    await db.execute(
      sql`insert into user_roles(user_id,role) values(${ops},'operations_admin'),(${moderator},'catalogue_moderator')`,
    );
    await db.execute(
      sql`insert into merchants(id,slug,business_name,contact_email,contact_phone,state,lga,address,status,registration_state) values(${merchant},'lifecycle-store','Lifecycle Store','vendor@example.invalid','08000000000','Lagos','Ikeja','Test address','active','registered')`,
    );
    await db.execute(
      sql`insert into merchant_members(merchant_id,user_id,role) values(${merchant},${merchantUser},'owner')`,
    );
    await db.execute(
      sql`insert into products(id,merchant_id,title,slug,base_price_minor,status) values(${product},${merchant},'Lifecycle product','lifecycle-product',10000,'published')`,
    );
    await db.execute(
      sql`insert into product_variants(id,product_id,sku,title,price_minor) values(${variant},${product},'LIFECYCLE-SKU','Standard',10000)`,
    );
    await db.execute(
      sql`insert into inventory_levels(variant_id,available_quantity,reserved_quantity) values(${variant},8,2)`,
    );
    async function order(status: string) {
      const orderId = id();
      await db.execute(
        sql`insert into orders(id,order_number,buyer_id,merchant_id,delivery_address,subtotal_minor,total_amount_minor,status) values(${orderId},${"TEST-" + orderId},${buyer},${merchant},'{}',10000,10000,${status}::order_status_type)`,
      );
      return orderId;
    }
    const original = supabaseAdmin.auth.getUser.bind(supabaseAdmin.auth);
    const tokens = new Map<string, string>();
    for (const user of [buyer, merchantUser, outsider, ops, moderator])
      tokens.set(
        user,
        "test." +
          Buffer.from(
            JSON.stringify({
              sub: user,
              aal: "aal2",
              iat: Math.floor(Date.now() / 1000),
            }),
          ).toString("base64url") +
          ".test",
      );
    supabaseAdmin.auth.getUser = (async (token: string) => {
      const user = [...tokens.entries()].find(
        ([, value]) => value === token,
      )?.[0];
      return {
        data: {
          user: user
            ? {
                id: user,
                email: user + "@example.invalid",
                email_confirmed_at: new Date().toISOString(),
              }
            : null,
        },
        error: user ? null : new Error("Invalid token"),
      };
    }) as any;
    const wrapper = express();
    wrapper.use((_req, _res, next) => withDatabase(database, next));
    wrapper.use(createApp());
    const server = await new Promise<import("node:http").Server>(
      (resolve, reject) => {
        const server = wrapper.listen(0, "127.0.0.1", () => resolve(server));
        server.once("error", reject);
      },
    );
    t.after(async () => {
      supabaseAdmin.auth.getUser = original;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    });
    const base = `http://127.0.0.1:${(server.address() as import("node:net").AddressInfo).port}`;
    async function request(
      route: string,
      user: string | null = buyer,
      method = "GET",
      body?: unknown,
      key: string = id(),
      extra: Record<string, string> = {},
    ) {
      const response = await fetch(base + route, {
        method,
        headers: {
          ...(user ? { Authorization: `Bearer ${tokens.get(user)}` } : {}),
          "Content-Type": "application/json",
          "Idempotency-Key": key,
          ...extra,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      return { status: response.status, body: (await response.json()) as any };
    }
    await t.test("Shopping is private to each buyer, retryable and revision protected", async () => {
      const route = "/v1/shopping/me";
      const snapshot = {
        cart: [{productId: product, variantId: variant, priceMinor: 10000, quantity: 2,
          name: "Lifecycle product", merchantId: merchant, merchant: "Lifecycle Store"}],
        saved: [product], recent: [product], searches: ["private query"],
        addresses: [{id: "home", title: "Home", recipient: "Test", phone: "08000000000",
          state: "Lagos", city: "Ikeja", street: "Test street", isDefault: true}],
        selectedAddressId: "home",
      };
      const first = { revision: 0, snapshot };
      assert.equal((await request(route, null)).status, 401);
      assert.equal((await request(route, outsider, "PUT", {...first, buyerId: buyer})).status, 400);
      assert.equal((await request(route, buyer, "PUT", first)).body.data.revision, 1);
      assert.equal((await request(route, buyer, "PUT", first)).body.data.revision, 1);
      assert.equal((await request(route, outsider)).body.data.snapshot, null);
      assert.equal((await request(route, outsider, "PUT", {...first, revision: 1})).status, 409);
      assert.deepEqual((await request(route, buyer)).body.data.snapshot, snapshot);
      const changed = {...snapshot, searches: [], recent: []};
      assert.equal((await request(route, buyer, "PUT", {revision: 1, snapshot: changed})).body.data.revision, 2);
      assert.equal((await request(route, buyer, "PUT", {...first, revision: 1})).status, 409);
      assert.deepEqual((await request(route, buyer)).body.data.snapshot, changed);
      const [access] = await db.execute(sql`select has_table_privilege('authenticated', 'shopper_state', 'select') as allowed`);
      assert.equal(access.allowed, false);
    });
    await t.test("Live collections, batched products and spelling suggestions use published listings", async () => {
      const shelves = await request("/v1/catalog/collections", null);
      assert.equal(shelves.status, 200, JSON.stringify(shelves.body));
      assert.ok(shelves.body.data.budget.includes(product));
      assert.ok(!shelves.body.data.trending.includes(product));
      const suggestions = await request("/v1/catalog/suggestions?q=Lifeccyle", null);
      assert.ok(suggestions.body.data.some((hit: any) => hit.label === "Lifecycle product"));
      const batch = await request("/v1/catalog/products?pageSize=50&ids=" + id(), null);
      assert.deepEqual(batch.body.data.items, []);
    });
    await t.test(
      "A confirmed identity without a merchant receives an onboarding contract",
      async () => {
        const workspace = await request("/v1/vendor/me", outsider);
        assert.equal(workspace.status, 200, JSON.stringify(workspace.body));
        assert.deepEqual(workspace.body.data.merchants, []);
      },
    );
    await t.test('Phone accounts can link email and onboarding records the accepted agreement',async t=>{
      const mobile=id();
      await db.execute(sql`insert into auth.users(id) values(${mobile})`);
      await db.execute(sql`update auth.users set email='linked@example.invalid' where id=${mobile}`);
      assert.equal((await query(sql`select email from profiles where id=${mobile}`))[0].email,'linked@example.invalid');
      const env={...process.env};
      t.after(()=>{for(const key of ['MERCHANT_AGREEMENT_VERSION','MERCHANT_AGREEMENT_URL']){
        if(env[key]) process.env[key]=env[key]; else delete process.env[key];
      }});
      process.env.MERCHANT_AGREEMENT_VERSION='test-v1';
      process.env.MERCHANT_AGREEMENT_URL='https://example.invalid/agreement';
      const form={fullName:'Fixture Owner',businessName:'Fixture Studio',contactEmail:'owner@example.invalid',
        contactPhone:'08000000000',state:'Lagos State',lga:'Ikeja',address:'Test business address'};
      const onboard=(agreementVersion?:string)=>request('/v1/vendor/onboarding',outsider,'POST',{...form,agreementVersion});
      assert.equal((await onboard()).status,409);
      assert.equal((await onboard('old')).status,409);
      const result=await onboard('test-v1');
      assert.equal(result.status,201,JSON.stringify(result.body));
      assert.equal((await query(sql`select version from merchant_agreements where user_id=${outsider}`))[0].version,'test-v1');
    });
    await t.test("Health fails closed when the database cannot be reached", async () => {
      const unavailable = express();
      const unavailableDatabase = {
        execute: async () => {
          throw Error("database unavailable");
        },
      } as unknown as Database;
      unavailable.use((_req, _res, next) =>
        withDatabase(unavailableDatabase, next),
      );
      unavailable.use(createApp());
      const unavailableServer = await new Promise<import("node:http").Server>(
        (resolve, reject) => {
          const server = unavailable.listen(0, "127.0.0.1", () =>
            resolve(server),
          );
          server.once("error", reject);
        },
      );
      try {
        const url = `http://127.0.0.1:${(unavailableServer.address() as import("node:net").AddressInfo).port}/health`;
        const response = await fetch(url);
        assert.equal(response.status, 503);
        assert.deepEqual(await response.json(), {
          status: "unhealthy",
          service: "@sellfastbuyfast/core-api",
        });
      } finally {
        await new Promise<void>((resolve) =>
          unavailableServer.close(() => resolve()),
        );
      }
    });
    await t.test('Vendor photo draft enters admin review and appears to shoppers only after approval', async () => {
      const [bucket] = await query(sql`select * from storage.buckets where id='product-media'`);
      assert.equal(bucket.public, true);
      assert.equal(Number(bucket.file_size_limit), 5 * 1024 * 1024);
      const categories = (await request('/v1/catalog/categories?tree=true', null)).body.data;
      assert.equal(categories.length, 15);
      assert.equal(categories.flatMap((root: any) => root.subcategories).length, 121);
      assert.ok(categories.every((root: any) => root.subcategories.length > 0));
      for (const root of categories) {
        const response = await request('/v1/catalog/categories/' + root.slug + '/taxonomy', null);
        assert.equal(response.status, 200, JSON.stringify(response.body));
        assert.deepEqual(response.body.data.subcategories.map((child: any) => child.id), root.subcategories.map((child: any) => child.id));
      }
      const legacyHousehold = await request('/v1/catalog/categories/home-office/taxonomy', null);
      assert.equal(legacyHousehold.status, 200);
      assert.ok(legacyHousehold.body.data.subcategories.some((child: any) => child.slug === 'cookware'));
      assert.ok(legacyHousehold.body.data.subcategories.some((child: any) => child.slug === 'office-supplies-stationery'));
      const legacyPersonalCare = await request('/v1/catalog/categories/health-beauty/taxonomy', null);
      assert.equal(legacyPersonalCare.status, 200);
      assert.ok(legacyPersonalCare.body.data.subcategories.some((child: any) => child.slug === 'oral-care'));
      assert.ok(legacyPersonalCare.body.data.subcategories.some((child: any) => child.slug === 'luxury-perfumes'));
      assert.equal((await request('/v1/catalog/categories/home-beauty/taxonomy', null)).status, 404);
      const garden = categories.find((root: any) => root.slug === 'garden-outdoors');
      const category = garden.subcategories.find((child: any) => child.slug === 'gardening-tools').id;
      const originalFrom = supabaseAdmin.storage.from;
      let signedPath = '';
      supabaseAdmin.storage.from = ((name: string) => {
        assert.equal(name, 'product-media');
        return {
          createSignedUploadUrl: async (path: string) => {
            signedPath = path;
            return { data: { token: 'test-token', signedUrl: 'https://storage.example.invalid/upload' }, error: null };
          },
          getPublicUrl: (path: string) => ({ data: { publicUrl: 'https://storage.example.invalid/' + path } }),
        };
      }) as any;
      let imageUrl = '';
      let secondImageUrl = '';
      try {
        const uploadRoute = `/v1/catalog-management/merchant/${merchant}/media/upload-url`;
        const input = {contentType: 'image/png', sizeBytes: 1024, filename: 'photo.png'};
        assert.equal((await request(uploadRoute, outsider, 'POST', input)).status, 403);
        assert.equal((await request(uploadRoute, merchantUser, 'POST', {...input, sizeBytes: 6 * 1024 * 1024})).status, 400);
        const upload = await request(uploadRoute, merchantUser, 'POST', input);
        assert.equal(upload.status, 201, JSON.stringify(upload.body));
        assert.ok(signedPath.startsWith(merchant + '/products/'));
        imageUrl = upload.body.data.publicUrl;
        const secondUpload = await request(uploadRoute, merchantUser, 'POST', input);
        assert.equal(secondUpload.status, 201, JSON.stringify(secondUpload.body));
        secondImageUrl = secondUpload.body.data.publicUrl;
      } finally {
        supabaseAdmin.storage.from = originalFrom;
      }
      const listingHighlights = ['Raised drainage base', 'Weather-resistant resin'];
      const listingSpecifications = { Material: 'Resin', Finish: 'Matte' };
      const created = await request(`/v1/catalog-management/merchant/${merchant}/products`, merchantUser, 'POST', {
        title: 'Vendor photo listing', description: 'Lightweight resin planter with a drainage base for balcony flowers.', categoryId: category, weightKg: null, dimensionsCm: 'wrong dimensions',
        highlights: listingHighlights,
        specifications: listingSpecifications,
        variants: [{sku: 'PHOTO-TEST', priceMinor: 20000, availableQuantity: 4}],
        media: [imageUrl, secondImageUrl].map((mediaUrl) => ({mediaUrl, mediaType: 'image'})),
      });
      assert.equal(created.status, 201, JSON.stringify(created.body));
      assert.deepEqual(created.body.data.highlights, listingHighlights);
      assert.deepEqual(created.body.data.specifications, listingSpecifications);
      const productId = created.body.data.id;
      const root = `/v1/catalog-management/products/${productId}`;
      const visible = async (filters = 'categorySlug=garden-outdoors&subCategorySlug=gardening-tools') =>
        (await request('/v1/catalog/products?' + filters, null)).body.data.find((p: any) => p.id === productId);
      assert.equal(await visible(), undefined);
      const cover = async () => (await request('/v1/catalog/categories/garden-outdoors/taxonomy', null))
        .body.data.subcategories.find((child: any) => child.slug === 'gardening-tools').coverImageUrl;
      assert.equal(await cover(), null);
      assert.equal((await request(root + '/submit', merchantUser, 'POST', {})).status, 200);
      assert.equal(await visible(), undefined);
      const queue = await request('/v1/catalog-management/moderation/queue', moderator);
      assert.equal(queue.body.data.find((p: any) => p.id === productId).media[0].mediaUrl, imageUrl);
      assert.equal((await request(root + '/moderate', merchantUser, 'POST', {decision: 'publish', note: 'Photo reviewed and approved.'})).status, 403);
      const detail = await request(`/v1/admin/catalogue/${productId}`, moderator);
      assert.equal(detail.status, 200, JSON.stringify(detail.body));
      assert.equal(detail.body.data.record.weightKg, null);
      assert.equal(detail.body.data.record.dimensionsCm, 'wrong dimensions');
      assert.deepEqual(detail.body.data.record.highlights, listingHighlights);
      assert.deepEqual(detail.body.data.record.specifications, listingSpecifications);
      await db.execute(sql`update merchants set registration_state='not_registered' where id=${merchant}`);
      const approved = await request(root + '/moderate', moderator, 'POST', {decision: 'publish', note: 'Photo reviewed and approved.'}, id(), {'If-Match': String(detail.body.data.record.version)});
      assert.equal(approved.status, 200, JSON.stringify(approved.body));
      assert.equal((await visible()).media[0].mediaUrl, imageUrl);
      assert.equal(await cover(), imageUrl);
      assert.equal((await visible('categorySlug=garden-outdoors')).subCategorySlug, 'gardening-tools');
      assert.equal(await visible('categorySlug=garden-outdoors&subCategorySlug=planters-pots'), undefined);
      assert.equal((await visible()).description, 'Lightweight resin planter with a drainage base for balcony flowers.');
      assert.equal((await visible()).dimensionsCm, 'wrong dimensions');
      assert.equal((await request('/v1/catalog/products/' + productId, null)).status, 200);
      await db.execute(sql`update merchants set registration_state='registered' where id=${merchant}`);
      const home = await request('/v1/catalog/products?pageSize=24&sortBy=recommended&inStock=true', null);
      assert.equal(home.status, 200);
      assert.ok(home.body.data.items.some((item: any) => item.id === productId));
      for (const item of home.body.data.items) {
        assert.ok(!item.merchantVacationMode && item.variants.some((v: any) => v.availableQuantity > 0));
      }
      const mediaId = created.body.data.media[0].id;
      const changed = await request(`/v1/catalog-management/media/${mediaId}`, merchantUser, 'PATCH', {mediaUrl: imageUrl + '?replacement=1'});
      assert.equal(changed.status, 200, JSON.stringify(changed.body));
      assert.equal(await visible(), undefined, 'Replacing approved media requires another review');

      // A moderator comment is guidance, not a vendor-side submission lock.
      // The same rejected listing can return to the queue unchanged, and only
      // a subsequent moderator publish makes it visible to shoppers.
      assert.equal((await request(root + '/submit', merchantUser, 'POST', {})).status, 200);
      const rejectionDetail = await request(`/v1/admin/catalogue/${productId}`, moderator);
      const rejected = await request(root + '/moderate', moderator, 'POST', {decision: 'reject', note: 'work on this'}, id(), {'If-Match': String(rejectionDetail.body.data.record.version)});
      assert.equal(rejected.status, 200, JSON.stringify(rejected.body));
      assert.equal(await visible(), undefined, 'Rejected listings never appear to shoppers');
      assert.equal(rejected.body.data.rejectionReason, 'work on this');
      const unchanged = await request(root, merchantUser, 'PATCH', {
        title: 'Vendor photo listing',
        description: 'A complete product description for moderation.',
        categoryId: category,
        weightKg: 0.85,
        dimensionsCm: '33 × 21 × 12',
      });
      assert.equal(unchanged.status, 200, JSON.stringify(unchanged.body));
      assert.equal(unchanged.body.data.status, 'draft');
      assert.equal((await request(root + '/submit', merchantUser, 'POST', {})).status, 200);
      assert.ok((await request('/v1/catalog-management/moderation/queue', moderator)).body.data.some((p: any) => p.id === productId));
      const resubmissionDetail = await request(`/v1/admin/catalogue/${productId}`, moderator);
      const republished = await request(root + '/moderate', moderator, 'POST', {decision: 'publish', note: 'Approved after review.'}, id(), {'If-Match': String(resubmissionDetail.body.data.record.version)});
      assert.equal(republished.status, 200, JSON.stringify(republished.body));
      assert.ok(await visible(), 'Only an explicit moderator approval makes the resubmitted listing visible');
    });
    await t.test('Safari no-store preflight permits its browser-added cache headers', async () => {
      const response = await fetch(base + '/v1/admin/me', {
        method: 'OPTIONS',
        headers: {Origin: 'https://sell-fast-buy-fast-admin.vercel.app', 'Access-Control-Request-Method':'GET', 'Access-Control-Request-Headers':'authorization,cache-control,pragma'},
      });
      assert.equal(response.status,204);
      const allowed = response.headers.get('access-control-allow-headers')!.toLowerCase().split(',').map(value=>value.trim());
      for (const header of ['authorization','cache-control','pragma']) assert.ok(allowed.includes(header), header);
      assert.equal(response.headers.get('access-control-allow-origin'),'https://sell-fast-buy-fast-admin.vercel.app');
    });
    await t.test(
      "Payment boundary creates no order or stock mutation",
      async () => {
        assert.equal(
          (await request("/v1/orders/checkout", buyer, "POST", {})).status,
          503,
        );
        assert.equal(
          (await query(sql`select count(*)::int n from orders`))[0].n,
          0,
        );
        assert.equal(
          (
            await query(
              sql`select available_quantity from inventory_levels where variant_id=${variant}`,
            )
          )[0].available_quantity,
          8,
        );
      },
    );
    let deliveredOrder: string;
    const ratedLine = id();
    const rateItem = (stars: number, actor = buyer) =>
      request('/v1/orders/' + deliveredOrder + '/lines/' + ratedLine + '/rating', actor, 'PUT', { stars });
    await t.test(
      "Only the owning vendor fulfils; retries do not duplicate milestones",
      async () => {
        // Payment-confirmed is an isolated fixture, never a product endpoint or live seed.
        deliveredOrder = await order("payment_confirmed");
        const root = "/v1/fulfilment/orders/" + deliveredOrder;
        assert.equal(
          (await request(root + "/accept", outsider, "POST", {})).status,
          403,
        );
        assert.equal(
          (await request(root + "/accept", moderator, "POST", {})).status,
          403,
        );
        const accepted = await request(
          root + "/accept",
          merchantUser,
          "POST",
          {},
          "accept-once",
        );
        assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
        assert.equal(
          (
            await request(
              root + "/accept",
              merchantUser,
              "POST",
              {},
              "accept-once",
            )
          ).status,
          200,
        );
        assert.equal(
          (
            await request(root + "/ship", merchantUser, "POST", {
              carrier: "Test Carrier",
              trackingCode: "TRACK-1",
            })
          ).status,
          409,
        );
        assert.equal(
          (await request(root + "/pack", merchantUser, "POST", {})).status,
          200,
        );
        assert.equal(
          (
            await request(root + "/ship", merchantUser, "POST", {
              carrier: "Test Carrier",
              trackingCode: "TRACK-1",
            })
          ).status,
          200,
        );
        assert.equal(
          (
            await request(root + "/deliver", merchantUser, "POST", {
              deliveryEvidenceUrl: "https://evidence.example.invalid/proof.jpg",
            })
          ).status,
          403,
        );
        assert.equal(
          (await request("/v1/orders/" + deliveredOrder, outsider)).status,
          404,
        );
        await db.execute(sql`insert into order_lines(id,order_id,variant_id,product_title,variant_title,unit_price_minor,quantity,total_minor)
          values(${ratedLine},${deliveredOrder},${variant},'Lifecycle product','Standard',10000,1,10000)`);
        assert.equal((await rateItem(5)).status, 404);
        const details = await request("/v1/orders/" + deliveredOrder);
        assert.equal(details.status, 200);
        assert.equal(details.body.data.status, "in_transit");
      },
    );
    await t.test(
      "Signed delivery requires carrier ownership and replay-safe evidence",
      async () => {
        const body = {
          eventId: "DELIVERY-1",
          event: "delivered",
          orderId: deliveredOrder,
          deliveryEvidenceUrl: "https://evidence.example.invalid/proof.jpg",
        };
        const signature = (secret: string) =>
          crypto
            .createHmac("sha256", secret)
            .update(JSON.stringify(body))
            .digest("hex");
        assert.equal(
          (
            await request(
              "/v1/fulfilment/webhooks/test-carrier",
              null,
              "POST",
              body,
              id(),
              { "x-logistics-signature": "bad" },
            )
          ).status,
          401,
        );
        assert.equal(
          (
            await request(
              "/v1/fulfilment/webhooks/wrong-carrier",
              null,
              "POST",
              body,
              id(),
              { "x-logistics-signature": signature("isolated-wrong-key") },
            )
          ).status,
          403,
        );
        const headers = {
          "x-logistics-signature": signature("isolated-carrier-key"),
        };
        const delivered = await request(
          "/v1/fulfilment/webhooks/test-carrier",
          null,
          "POST",
          body,
          id(),
          headers,
        );
        assert.equal(delivered.status, 200, JSON.stringify(delivered.body));
        assert.equal((await rateItem(5, outsider)).status, 404);
        assert.equal((await rateItem(6)).status, 400);
        assert.equal((await rateItem(5)).status, 200);
        assert.equal((await rateItem(4)).status, 200);
        const ratingPath = '/v1/orders/' + deliveredOrder + '/lines/' + ratedLine + '/rating';
        assert.equal((await request(ratingPath, outsider, 'PUT', {stars:4, feedback:'as_described'})).status, 404);
        assert.equal((await request(ratingPath, buyer, 'PUT', {stars:4, feedback:'private data'})).status, 400);
        assert.equal((await request(ratingPath, buyer, 'PUT', {stars:4, feedback:'as_described'})).status, 200);
        const rated = (await request('/v1/catalog/products/' + product, null)).body.data;
        assert.equal(rated.reviewCount, 1);
        assert.equal(rated.reviews[0].feedback, 'as_described');
        assert.deepEqual(Object.keys(rated.reviews[0]).sort(), ['feedback','rating','updatedAt']);
        assert.ok((await request('/v1/catalog/collections', null)).body.data.trending.includes(product));
        assert.equal(rated.ratingAverage, 4);
        assert.equal(rated.buyerId, undefined);
        const own = (await request('/v1/orders/' + deliveredOrder)).body.data.lines[0];
        assert.equal(own.canRate, true);
        assert.equal(own.myRating, 4);
        assert.equal(
          (
            await request(
              "/v1/fulfilment/webhooks/test-carrier",
              null,
              "POST",
              body,
              id(),
              headers,
            )
          ).body.data.status,
          "already_processed",
        );
        assert.equal(
          (
            await query(
              sql`select count(*)::int n from notifications where user_id=${buyer} and type='order_delivered'`,
            )
          )[0].n,
          1,
        );
      },
    );
    await t.test(
      "Buyer return, vendor decision and admin receipt connect without releasing money",
      async () => {
        const created = await request(
          "/v1/customer-care/returns",
          buyer,
          "POST",
          { orderId: deliveredOrder, reason: "Delivered item is damaged" },
        );
        assert.equal(created.status, 201, JSON.stringify(created.body));
        const returnId = created.body.data.id;
        assert.equal(
          (
            await request("/v1/customer-care/returns", buyer, "POST", {
              orderId: deliveredOrder,
              reason: "Duplicate return",
            })
          ).status,
          409,
        );
        assert.equal(
          (
            await request(
              "/v1/customer-care/returns/" + returnId + "/decision",
              merchantUser,
              "POST",
              {
                decision: "approved",
                note: "Inspected the submitted details.",
              },
            )
          ).status,
          200,
        );
        const detail = await request("/v1/admin/returns/" + returnId, ops);
        const received = await request(
          "/v1/customer-care/returns/" + returnId + "/received",
          ops,
          "POST",
          { note: "Returned package received and inspected." },
          id(),
          { "If-Match": detail.body.data.record.version },
        );
        assert.equal(received.status, 200, JSON.stringify(received.body));
        assert.equal(
          (
            await query(
              sql`select status from admin_refund_reviews where return_id=${returnId}`,
            )
          )[0].status,
          "review_required",
        );
        assert.equal(await completeEligibleOrders(), 0);
        assert.equal(
          (await query(sql`select count(*)::int n from journal_entries`))[0].n,
          0,
        );
      },
    );
    await t.test(
      "Cancellation and expiry return reserved stock exactly once",
      async () => {
        for (const mode of ["cancel", "expire"]) {
          const orderId = await order("pending_payment");
          await db.execute(
            sql`insert into inventory_reservations(order_id,variant_id,quantity,expires_at,status) values(${orderId},${variant},1,clock_timestamp()-interval '1 minute','active')`,
          );
          if (mode === "cancel") {
            const historic = (await request('/v1/orders/' + orderId, buyer)).body.data;
            assert.equal(historic.includedVatMinor, null);
            const retry = await request('/v1/payments/initialize', buyer, 'POST', {orderId});
            assert.equal(retry.body.error.code, 'PRICING_UNAVAILABLE');
            assert.equal(
              (
                await request(
                  "/v1/orders/" + orderId + "/cancel",
                  buyer,
                  "POST",
                  { reason: "Changed my mind" },
                  "cancel-once",
                )
              ).status,
              200,
            );
            assert.equal(
              (
                await request(
                  "/v1/orders/" + orderId + "/cancel",
                  buyer,
                  "POST",
                  { reason: "Changed my mind" },
                  "cancel-once",
                )
              ).status,
              200,
            );
          } else {
            assert.equal(await releaseExpiredReservations(), 1);
            assert.equal(await releaseExpiredReservations(), 0);
          }
        }
        const [stock] = await query(
          sql`select available_quantity,reserved_quantity from inventory_levels where variant_id=${variant}`,
        );
        assert.equal(stock.available_quantity, 10);
        assert.equal(stock.reserved_quantity, 0);
      },
    );
    await t.test(
      "Runner is authenticated, records readiness, and does not overlap a live lease",
      async () => {
        assert.equal(validRunnerSecret("Bearer short", "short"), false);
        assert.equal(
          (await request("/internal/operations/run", null, "POST", {})).status,
          401,
        );
        assert.equal((await request("/ready", null)).status, 503);
        const result = await request(
          "/internal/operations/run",
          null,
          "POST",
          {},
          id(),
          { Authorization: "Bearer " + config.operationsSecret },
        );
        assert.equal(result.status, 200, JSON.stringify(result.body));
        assert.equal((await request("/ready", null)).status, 200);
        await db.execute(
          sql`update operations_runtime set lease_until=clock_timestamp()+interval '1 minute' where name='nonpayment-maintenance'`,
        );
        let ran = false;
        const busy = await leasedJob("nonpayment-maintenance", async () => {
          ran = true;
        });
        assert.equal(busy.status, "busy");
        assert.equal(ran, false);
        await assert.rejects(() =>
          leasedJob("failure-test", async () => {
            throw Error("test");
          }),
        );
        assert.equal(
          (
            await query(
              sql`select last_error is not null failed from operations_runtime where name='failure-test'`,
            )
          )[0].failed,
          true,
        );
      },
    );
    await t.test('Category browsing includes root listings, filters children, and pages approved products', async () => {
      const coat = id(), dress = id(), jacket = id(), concealed = id();
      for (const [productId, title, category, status] of [
        [coat, 'Catalogue coat', 'fashion', 'published'],
        [dress, 'Catalogue dress', 'dresses', 'published'],
        [jacket, 'Catalogue jacket', 'shirts-polos', 'published'],
        [concealed, 'Catalogue draft', 'dresses', 'draft'],
      ]) {
        await db.execute(sql`insert into products(id,merchant_id,title,slug,category_id,base_price_minor,status)
          select ${productId},${merchant},${title},${productId},id,1000,${status}::product_status_type
          from categories where slug=${category}`);
      }
      const rootOnly = await request('/v1/catalog/categories?root=true', null);
      assert.ok(rootOnly.body.data.some((c: any) => c.slug === 'fashion'));
      assert.ok(rootOnly.body.data.every((c: any) => !c.parentId));
      const taxonomy = await request('/v1/catalog/categories/fashion/taxonomy', null);
      assert.ok(taxonomy.body.data.subcategories.some((c: any) => c.slug === 'dresses'));
      const path = '/v1/catalog/products?categorySlug=fashion&search=Catalogue';
      const all = await request(path, null);
      assert.deepEqual(all.body.data.map((p: any) => p.id).sort(), [coat, dress, jacket].sort());
      assert.equal(all.body.data.find((p: any) => p.id === coat).subCategorySlug, null);
      const filtered = await request(path + '&subCategorySlug=dresses&pageSize=1', null);
      assert.deepEqual(filtered.body.data.items.map((p: any) => [p.id, p.categorySlug, p.subCategorySlug]), [[dress, 'fashion', 'dresses']]);
      assert.equal(filtered.body.data.nextCursor, null);
      const group = '&sectionSlugs=dresses,shirts-polos';
      const scoped = await request(path + group, null);
      assert.deepEqual(scoped.body.data.map((p: any) => p.id).sort(), [dress, jacket].sort());
      const scopedChild = await request(path + group + '&subCategorySlug=dresses', null);
      assert.deepEqual(scopedChild.body.data.map((p: any) => p.id), [dress]);
      assert.equal((await request(path + '&sectionSlugs=dresses,', null)).status, 400);
      const mismatch = await request('/v1/catalog/products?categorySlug=electronics&subCategorySlug=dresses&pageSize=1', null);
      assert.deepEqual(mismatch.body.data, { items: [], nextCursor: null });
      const first = (await request(path + '&pageSize=2', null)).body.data;
      const last = (await request(path + '&pageSize=2&after=' + first.nextCursor, null)).body.data;
      assert.equal(first.items.length, 2);
      assert.equal(last.nextCursor, null);
      assert.deepEqual([...first.items, ...last.items].map(p => p.id), all.body.data.map((p: any) => p.id));
      assert.equal((await request(path + '&after=bad&pageSize=1', null)).status, 400);
      assert.equal((await request(path + '&pageSize=100000', null)).status, 400);
      const lookup = async (query: string) => {
        const result = await request('/v1/catalog/products?pageSize=24&' + query, null);
        assert.equal(result.status, 200, JSON.stringify(result.body));
        return result.body.data.items.map((item: { id: string }) => item.id);
      };
      assert.deepEqual(await lookup('q=CATALOGUE%20dre'), [dress]);
      assert.deepEqual(await lookup('q=CATALOGUE%20dre&inStock=true&sortBy=recommended'), []);
      assert.ok((await lookup('q=Lifecycle%20Store')).includes(dress));
      assert.deepEqual(await lookup('q=Catalogue&merchantId=' + merchant), [coat, dress, jacket].sort());
      assert.deepEqual(await lookup('q=Catalogue&merchantId=' + id()), []);
      assert.deepEqual(await lookup('q=%25'), []);
      const detail = '/v1/catalog/products/' + dress;
      const live = (await request(detail, null)).body.data;
      assert.deepEqual([live.id, live.merchantId, live.subCategorySlug], [dress, merchant, 'dresses']);
      await db.execute(sql`update products set status='draft' where id=${dress}`);
      assert.equal((await request(detail, null)).status, 404);
      assert.equal((await request('/v1/catalog/products/missing', null)).status, 404);
      assert.deepEqual(await lookup('q=Catalogue%20dress'), []);
      assert.ok(!(await lookup('merchantId=' + merchant)).includes(dress));
      assert.ok(!(await lookup('categorySlug=fashion')).includes(dress));
    });
    await t.test('Checkout uses a single buyer-bound, unexpired courier quote', async (t) => {
      const input = {
        merchantId: merchant, items: [{ variantId: variant, quantity: 2 }],
        deliveryAddress: { contactName: 'Test Buyer', contactPhone: '+2348012345678',
          streetAddress: '12 Example Road', lga: 'Ikeja', state: 'Lagos' },
      };
      const key = config.fulfilment.shipbubbleApiKey;
      t.after(() => { config.fulfilment.shipbubbleApiKey = key; config.paymentMode = 'mock'; });
      config.fulfilment.shipbubbleApiKey = 'isolated-provider-key';
      const realFetch = globalThis.fetch;
      const courier = { courier_id: 'fixture', courier_name: 'Fixture Courier', service_code: 'standard',
        currency: 'NGN', rate_card_currency: 'NGN', rate_card_amount: 3100.75, total: 2300, service_type: 'pickup' };
      let labels=0;
      let shipmentStatus='picked_up';
      let rates = [courier];
      t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
        if (String(url).startsWith(base + '/')) return realFetch(url, options);
        if(url==='https://api.shipbubble.com/v1/shipping/labels/list/SB-TEST') {
          return Response.json({status:'success',data:{results:[{order_id:'SB-TEST',status:shipmentStatus}]}});
        }
        const body = JSON.parse(String(options.body));
        if(url==='https://api.shipbubble.com/v1/shipping/labels') {
          labels++;
          assert.deepEqual(body,{request_token:'internal-only',courier_id:'fixture',service_code:'standard'});
          return Response.json({status:'success',data:{order_id:'SB-TEST',status:'pending',waybill_document:'https://storage.googleapis.com/fixture/label.pdf'}});
        }
        if (url === 'https://api.shipbubble.com/v1/shipping/address/validate') {
          assert.match(body.address, /Ikeja, Lagos, Nigeria/);
          return Response.json({status: 'success', data: { country_code: 'NG', address_code: 456 }});
        }
        assert.equal(url, 'https://api.shipbubble.com/v1/shipping/fetch_rates');
        assert.equal(body.sender_address_code, 123);
        assert.equal(body.reciever_address_code, 456);
        assert.deepEqual(body.package_dimension, {length: 20, width: 10, height: 8});
        assert.equal(body.package_items[0].quantity, 2);
        return Response.json({status: 'success', data: { request_token: 'internal-only', couriers: rates }});
      });
      const quote = () => request('/v1/orders/delivery-quote', buyer, 'POST', input);
      assert.equal((await quote()).body.error.code, 'DELIVERY_UNAVAILABLE');
      await db.execute(sql`insert into delivery_pickups values (${merchant},123)`);
      await db.execute(sql`insert into delivery_package_categories select id,789 from categories where slug='fashion'`);
      await db.execute(sql`update products set category_id=(select id from categories where slug='dresses'),
        dimensions_cm='20 × 10 × 4', weight_kg=0.4 where id=${product}`);
      rates = [{...courier, service_type: 'dropoff'}];
      assert.equal((await quote()).body.error.code, 'DELIVERY_UNAVAILABLE');
      rates = [courier];
      await db.execute(sql`update products set status='draft' where id=${product}`);
      assert.equal((await quote()).body.error.code, 'ITEM_UNAVAILABLE');
      await db.execute(sql`update products set status='published' where id=${product}`);
      const oldPricing = { ...config.pricing };
      t.after(() => { Object.assign(config.pricing, oldPricing); });
      Object.assign(config.pricing, { platformCommissionBps: 625, policyVersion: 'fixture-gross-v1',
        deliveryVatBps: 0, commissionVatBps: 750 });
      config.paymentMode = 'paystack';
      assert.equal((await quote()).body.error.code, 'PRICING_UNAVAILABLE');
      const [categoryRow] = await query(sql`select category_id from products where id=${product}`);
      const categoryId = String(categoryRow.category_id);
      const pricingPath = '/v1/admin/pricing';
      const platformRule = {scope:'platform',commissionBps:625,deliveryVatBps:0,commissionVatBps:750,treatment:null,
        goodsVatBps:null,effectiveAt:null,reason:'Approved isolated test policy'};
      const categoryRule = {...platformRule, scope:'listing', merchantSlug:'lifecycle-store',categoryId,
        commissionBps:null,deliveryVatBps:null,commissionVatBps:null,treatment:'taxable',goodsVatBps:750};
      const previewRoute = '/v1/vendor/merchant/' + merchant + '/pricing-preview';
      const listingInput = {categoryId,prices:[1075000,2150000]};
      const initialQueue = await request(pricingPath,ops);
      assert.equal(initialQueue.status,200,JSON.stringify(initialQueue.body));
      assert.ok(initialQueue.body.data.review.some((p:{id:string})=>p.id===product));
      assert.equal((await request(pricingPath+'/activate',merchantUser,'POST',categoryRule)).status,403);
      assert.equal((await request(previewRoute,outsider,'POST',listingInput)).status,403);
      const apply = async (rule: object) => {
        const before = await request(pricingPath+'/preview',ops,'POST',rule);
        assert.equal(before.status,200,JSON.stringify(before.body));
        const input = {...rule,revision:before.body.data.revision};
        const applied = await request(pricingPath+'/activate',ops,'POST',input);
        assert.equal(applied.status,200,JSON.stringify(applied.body));
        return input;
      };
      await apply(platformRule);
      const previous = await apply(categoryRule);
      assert.ok(!(await request(pricingPath,ops)).body.data.review.some((p:{id:string})=>p.id===product));
      assert.equal((await request(pricingPath+'/activate',ops,'POST',previous)).status,409);
      await apply({...categoryRule,goodsVatBps:0,treatment:'exempt',effectiveAt:'2099-01-01T00:00:00.000Z'});
      const studio = await request(previewRoute,merchantUser,'POST',listingInput);
      assert.equal(studio.status,200,JSON.stringify(studio.body));
      assert.deepEqual(studio.body.data.items.map((i:{vat:number}) => i.vat),[75000,150000]);
      assert.equal(studio.body.data.items[0].fee,67188);
      const response = await quote();
      assert.equal(response.status, 200, JSON.stringify(response.body));
      const saved = response.body.data;
      assert.equal(saved.includedVatMinor, 1395);
      assert.equal(saved.feeMinor, 310075);
      assert.equal(saved.subtotalMinor, 20000);
      assert.deepEqual(saved.itemPrices, [{ variantId: variant, unitPriceMinor: 10000 }]);
      assert.equal(JSON.stringify(saved).includes('internal-only'), false);

      config.paymentMode = 'paystack';
      const initialize = t.mock.method(PaystackClient, 'initializeTransaction', async (payment: Parameters<typeof PaystackClient.initializeTransaction>[0]) => {
        assert.equal(payment.amountMinor, 330075);
        return { authorizationUrl: 'https://example.invalid/pay', accessCode: 'fixture', reference: payment.reference };
      });
      const checkout = { ...input, deliveryQuoteId: saved.id, feeMinor: 1 };
      const submit = (body: unknown, actor = buyer, key: string = id()) => request('/v1/orders/checkout', actor, 'POST', body, key);
      assert.equal((await submit(checkout, outsider)).body.error.code, 'DELIVERY_QUOTE_STALE');
      assert.equal((await submit({...checkout, deliveryAddress: {...input.deliveryAddress, lga: 'Yaba'}})).body.error.code, 'DELIVERY_QUOTE_STALE');
      await db.execute(sql`update delivery_quotes set expires_at=now() where id=${saved.id}`);
      assert.equal((await submit(checkout)).body.error.code, 'DELIVERY_QUOTE_STALE');
      assert.equal(initialize.mock.callCount(), 0);
      const fresh = await quote();
      checkout.deliveryQuoteId = fresh.body.data.id;
      // A courier can reuse an address code when verifying a changed origin.
      await db.execute(sql`update delivery_pickups set version=1 where merchant_id=${merchant}`);
      assert.equal((await submit(checkout)).body.error.code, 'DELIVERY_QUOTE_STALE');
      assert.equal(initialize.mock.callCount(), 0);
      await db.execute(sql`update delivery_pickups set version=0 where merchant_id=${merchant}`);
      await db.execute(sql`update product_variants set price_minor=10001 where id=${variant}`);
      assert.equal((await submit(checkout)).body.error.code, 'DELIVERY_QUOTE_STALE');
      assert.equal(initialize.mock.callCount(), 0);
      await db.execute(sql`update product_variants set price_minor=10000 where id=${variant}`);
      await apply({...categoryRule,productId:product,treatment:'exempt',goodsVatBps:0});
      assert.equal((await submit(checkout)).body.error.code, 'DELIVERY_QUOTE_STALE');
      assert.equal(initialize.mock.callCount(), 0);
      await apply({...categoryRule,productId:product});
      const reviewed = await quote();
      assert.equal(reviewed.status,200,JSON.stringify(reviewed.body));
      checkout.deliveryQuoteId = reviewed.body.data.id;
      const retryKey = id();
      const placed = await submit(checkout, buyer, retryKey);
      assert.equal(placed.status, 201, JSON.stringify(placed.body));
      assert.equal(placed.body.data.amountMinor, 330075);
      assert.deepEqual((await submit(checkout, buyer, retryKey)).body, placed.body);
      assert.equal((await submit(checkout)).body.error.code, 'DELIVERY_QUOTE_STALE');
      assert.equal(initialize.mock.callCount(), 1);
      const orderId = placed.body.data.orderId;
      const reopened = await request('/v1/payments/initialize',buyer,'POST',{orderId});
      assert.equal(reopened.body.data.reference,placed.body.data.reference);
      assert.equal(reopened.body.data.authorizationUrl,placed.body.data.paymentAuthorizationUrl);
      assert.equal(initialize.mock.callCount(),1);
      await apply({...categoryRule,productId:product,treatment:'exempt',goodsVatBps:0});
      const receipt = (await request('/v1/orders/' + orderId, buyer)).body.data;
      assert.deepEqual([receipt.totalAmountMinor, receipt.includedVatMinor, receipt.deliveryVatMinor,
        receipt.paymentReference], [330075, 1395, 0, null]);
      assert.equal(receipt.platformCommissionMinor, undefined);
      assert.equal(receipt.commissionVatMinor, undefined);
      assert.equal(receipt.lines[0].commissionRateBps, undefined);
      const buyerOrders = (await request('/v1/orders', buyer)).body.data;
      const buyerOrder = buyerOrders.find((row: { id: string }) => row.id === orderId);
      assert.equal(buyerOrder.totalAmountMinor, 330075);
      assert.equal(buyerOrder.platformCommissionMinor, undefined);
      assert.equal(buyerOrder.lines[0].commissionMinor, undefined);

      // Exercise the direct database role as well as the Core API projection.
      await pg.query("select set_config('request.jwt.claim.sub', $1, false)", [buyer]);
      await pg.exec('set role authenticated');
      try {
        const ownOrder = await pg.query('select id from public.orders where id = $1', [orderId]);
        assert.deepEqual(ownOrder.rows, [{ id: orderId }]);
        const ownLines = await pg.query('select order_id from public.order_lines where order_id = $1', [orderId]);
        assert.ok(ownLines.rows.length > 0);
        await assert.rejects(pg.query('select platform_commission_minor, commission_vat_minor from public.orders'), { code: '42501' });
        await assert.rejects(pg.query('select commission_minor, commission_rate_bps from public.order_lines'), { code: '42501' });
        await pg.query("select set_config('request.jwt.claim.sub', $1, false)", [outsider]);
        assert.deepEqual((await pg.query('select id from public.orders where id = $1', [orderId])).rows, []);
      } finally {
        await pg.exec('reset role');
      }
      const vendorOrders = (await request('/v1/fulfilment/merchant/' + merchant + '/orders', merchantUser)).body.data;
      const merchantOrder = vendorOrders.find((row: { id: string }) => row.id === orderId);
      assert.deepEqual([merchantOrder.platformCommissionMinor, merchantOrder.commissionVatMinor,
        merchantOrder.lines[0].commissionRateBps], [1250, 87, 625]);
      assert.equal(receipt.lines[0].vatRateBps, 750);
      assert.equal((await request('/v1/orders/' + orderId, outsider)).status, 404);
      const overview = (await request(`/v1/vendor/merchant/${merchant}/overview`, merchantUser)).body.data;
      assert.equal(overview.commissionRateBps, 625);
      const reference = placed.body.data.reference;
      t.mock.method(PaystackClient, 'verifyTransaction', async () => ({
        status: 'success' as const, amountMinor: 330075, currency: 'NGN', raw: {},
      }));
      const verify = () => request('/v1/payments/verify/' + reference, buyer);
      assert.equal((await verify()).body.data.status, 'payment_confirmed');
      assert.equal((await verify()).body.data.alreadyProcessed, true);
      const merchantQueue = await request('/v1/fulfilment/merchant/' + merchant + '/orders', merchantUser);
      const staffOrder = await request('/v1/admin/orders/' + orderId, ops);
      assert.equal(staffOrder.status, 200, JSON.stringify(staffOrder.body));
      assert.equal(staffOrder.body.data.record.id, orderId);
      assert.equal(staffOrder.body.data.record.status, 'payment_confirmed');
      assert.equal(merchantQueue.body.data.find((o: any) => o.id === orderId).status, 'payment_confirmed');
      assert.equal((await request('/v1/admin/orders/' + orderId, buyer)).status, 403);
      assert.equal((await request('/v1/orders/' + orderId, buyer)).body.data.paymentReference, reference);
      config.fulfilment.bookingEnabled=true;
      t.after(()=>{config.fulfilment.bookingEnabled=false;});
      const fulfil='/v1/fulfilment/orders/'+orderId;
      assert.equal((await request(fulfil+'/accept',merchantUser,'POST',{})).status,200);
      assert.equal((await request(fulfil+'/pack',merchantUser,'POST',{})).status,200);
      assert.equal(await processShipment(),true);
      assert.equal(await processShipment(),false);
      const ship=await request(fulfil+'/ship',merchantUser,'POST',{carrier:'Test Carrier',trackingCode:'TRACK-1'});
      assert.equal(ship.status,409);
      const poll=async()=>{
        await db.execute(sql`update shipbubble_bookings set next_check_at=now() where order_id=${orderId}`);
        await processShipment();
      };
      await poll();
      shipmentStatus='completed';
      await poll();
      assert.equal(labels,1);
      const tracked=(await request('/v1/orders/'+orderId,buyer)).body.data;
      assert.equal(tracked.shipment.trackingCode,'SB-TEST');
      assert.equal(tracked.status,'in_transit');
      assert.equal(JSON.stringify(tracked).includes('label.pdf'),false);
      const inTransit=(await request('/v1/admin/orders/'+orderId,ops)).body.data.record;
      assert.equal(inTransit.bookingStatus,'completed');
      const proof=await request('/v1/admin/orders/'+orderId+'/confirm-delivery',ops,'POST',
        {deliveryEvidenceUrl:'https://evidence.example.invalid/proof.jpg',note:'Confirmed proof from courier.'},id(),{'If-Match':inTransit.version});
      assert.equal(proof.status,200,JSON.stringify(proof.body));
      await db.execute(sql`update orders set return_window_ends_at=now() where id=${orderId}`);
      await db.transaction(tx => completeDeliveredOrder(tx, {orderId}));
      const balances = await query(sql`select a.account_code, l.amount_minor::int as amount from journal_lines l
        join journal_entries j on j.id=l.journal_entry_id join ledger_accounts a on a.id=l.account_id
        where j.reference in (${'payment:' + reference},${'escrow-release:' + orderId}) and l.direction='credit'`);
      const credits = new Map(balances.map(row => [row.account_code, row.amount]));
      assert.equal(credits.get('2041'), 310075);
      assert.equal(credits.get('2042'), 87);
      assert.equal(credits.get('4000'), 1163);
      // A second purchase is paid, then cancelled before merchant acceptance.
      const again = await submit({...checkout, deliveryQuoteId:(await quote()).body.data.id});
      assert.equal(again.status,201,JSON.stringify(again.body));
      const paid = again.body.data;
      assert.equal((await request('/v1/payments/verify/'+paid.reference,buyer)).body.data.status,'payment_confirmed');
      const cancelPaid = (actor: string) => request('/v1/orders/'+paid.orderId+'/cancel', actor,'POST',{reason:'Changed my mind'},'paid-cancel');
      assert.equal((await cancelPaid(outsider)).status,404);
      const cancelled = await cancelPaid(buyer);
      assert.equal(cancelled.status,200,JSON.stringify(cancelled.body));
      assert.deepEqual((await cancelPaid(buyer)).body,cancelled.body);
      const [stock] = await query(sql`select available_quantity,reserved_quantity from inventory_levels where variant_id=${variant}`);
      assert.deepEqual([stock.available_quantity,stock.reserved_quantity],[8,0]);
      const reviews = await query(sql`select * from admin_refund_reviews where order_id=${paid.orderId}`);
      assert.equal(reviews.length,1);
      assert.equal(Number(reviews[0].amount_minor),330075);
      const reviewRoute = '/v1/admin/refunds/'+reviews[0].id+'/review';
      const approve = (user:string) => request(reviewRoute,user,'POST',{note:'Checked payment and cancellation.'},'refund-review',{'If-Match':String(reviews[0].admin_version)});
      assert.notEqual((await approve(ops)).status,200);
      const originalKey = config.paystackSecretKey;
      config.admin.financeEnabled = true;
      config.paystackSecretKey='isolated-paystack';
      t.after(()=>{config.admin.financeEnabled=false;config.paystackSecretKey=originalKey;});
      assert.equal((await approve(buyer)).status,403);
      const approval = await approve(ops);
      assert.equal(approval.status,200,JSON.stringify(approval.body));
      assert.deepEqual((await approve(ops)).body,approval.body);
      const create = t.mock.method(PaystackClient,'createRefund',async()=>{throw new Error('lost response');});
      await assert.rejects(processRefund(),/lost response/);
      const due = ()=>db.execute(sql`update refunds set next_check_at=now() where order_id=${paid.orderId}`);
      await due();
      const refundResult = {id:42,transaction:{reference:paid.reference},currency:'NGN',status:'processed',amount:1};
      t.mock.method(PaystackClient,'findRefund',async(reference:string)=>[{...refundResult,reference}]);
      await assert.rejects(processRefund(),/reconciliation/);
      await due();
      refundResult.amount=330075;
      await processRefund();
      assert.equal(await processRefund(),false);
      assert.equal(create.mock.callCount(),1);
      assert.equal((await request('/v1/orders/'+paid.orderId,buyer)).body.data.refund.status,'successful');
      const [refundJournal] = await query(sql`select count(*)::int n from journal_entries where entry_type='refund_settled'`);
      assert.equal(refundJournal.n,1);
      const bankRoute='/v1/payouts/merchant/'+merchant;
      const bankBody={number:'0000000000',code:'001'};
      const ownerName='Fixture Store';
      t.mock.method(PaystackClient,'listBanks',async()=>[{code:'001',name:'Test Bank',active:true,currency:'NGN'}]);
      t.mock.method(PaystackClient,'resolveBank',async()=>({account_number:bankBody.number,account_name:ownerName}));
      const recipient=t.mock.method(PaystackClient,'createRecipient',async()=>({recipient_code:'RCP_fixture',active:true,currency:'NGN',
        details:{account_number:bankBody.number,bank_code:'001'}}));
      const bankRequest=(actor:string,confirmedName?:string)=>request(bankRoute+'/bank',actor,'POST',{...bankBody,confirmedName});
      assert.equal((await bankRequest(outsider,ownerName)).status,403);
      assert.equal((await bankRequest(merchantUser)).body.data.name,ownerName);
      assert.equal((await bankRequest(merchantUser,'Changed name')).status,409);
      assert.equal(recipient.mock.callCount(),0);
      const verifiedBank=await bankRequest(merchantUser,ownerName);
      assert.equal(verifiedBank.status,200,JSON.stringify(verifiedBank.body));
      const balance=async()=>(await request(bankRoute+'/balance',merchantUser)).body.data;
      const funds=await balance();
      assert.equal(funds.availableMinor,18750);
      assert.equal(JSON.stringify(funds).includes('RCP_fixture'),false);
      const withdraw=(amountMinor:number,key:string)=>request('/v1/payouts/request',merchantUser,'POST',
        {merchantId:merchant,bankAccountId:funds.bank.id,amountMinor},key);
      assert.equal((await withdraw(18751,id())).status,409);
      const payout=await withdraw(15000,'payout-one');
      assert.equal(payout.status,201,JSON.stringify(payout.body));
      assert.deepEqual((await withdraw(15000,'payout-one')).body,payout.body);
      assert.equal((await balance()).availableMinor,3750);
      for(const action of ['approve','dispatch']){
        const r=await request('/v1/admin/payouts/'+payout.body.data.id,ops);
        const decision=await request('/v1/payouts/'+payout.body.data.id+'/'+action,ops,'POST',
          {note:'Reviewed payout and destination.'},id(),{'If-Match':r.body.data.record.version});
        assert.equal(decision.status,200,JSON.stringify(decision.body));
      }
      const transfer=t.mock.method(PaystackClient,'createTransfer',async()=>({transferCode:'TRF_fixture',status:'failed'}));
      assert.equal(await processPayoutOutbox(),true);
      assert.equal(await processPayoutOutbox(),false);
      assert.equal(transfer.mock.callCount(),1);
      assert.equal((await balance()).availableMinor,18750);
      const againPaid=await withdraw(10000,'payout-two');
      assert.equal(againPaid.status,201);
      for(const action of ['approve','dispatch']){
        const r=await request('/v1/admin/payouts/'+againPaid.body.data.id,ops);
        const decision=await request('/v1/payouts/'+againPaid.body.data.id+'/'+action,ops,'POST',
          {note:'Reviewed payout and destination.'},id(),{'If-Match':r.body.data.record.version});
        assert.equal(decision.status,200,JSON.stringify(decision.body));
      }
      const [transferRecord]=await query(sql`select provider_reference from payouts where id=${againPaid.body.data.id}`);
      transfer.mock.mockImplementation(async()=>({transferCode:'TRF_fixture2',status:'success'}));
      assert.equal(await processPayoutOutbox(),true);
      assert.equal((await balance()).availableMinor,8750);
      const ref=String(transferRecord.provider_reference);
      const callback=(event:string)=>{
        const payload={event,data:{id:123,reference:ref,amount:10000}};
        const signature=crypto.createHmac('sha512',config.paystackSecretKey).update(JSON.stringify(payload)).digest('hex');
        return request('/v1/payments/webhook/paystack',null,'POST',payload,id(),{'x-paystack-signature':signature});
      };
      const provider={reference:ref,amount:10000,status:'success',currency:'NGN'};
      t.mock.method(PaystackClient,'verifyTransfer',async()=>({status:provider.status,transferCode:'TRF_fixture2',raw:provider}));
      assert.equal((await callback('transfer.success')).status,200);
      provider.status='reversed';
      provider.amount=10001;
      assert.equal((await callback('transfer.reversed')).status,409);
      assert.equal((await balance()).availableMinor,8750);
      provider.amount=10000;
      assert.equal((await callback('transfer.reversed')).status,200);
      assert.equal((await callback('transfer.reversed')).body.status,'already_received');
      assert.equal((await balance()).availableMinor,18750);
      // A returned order refunds merchandise and leaves delivery on its original account.
      const returnBuyer=outsider;
      const nextQuote=await request('/v1/orders/delivery-quote',returnBuyer,'POST',input);
      assert.equal(nextQuote.status,200,JSON.stringify(nextQuote.body));
      const third=await submit({...checkout,deliveryQuoteId:nextQuote.body.data.id},returnBuyer);
      assert.equal(third.status,201,JSON.stringify(third.body));
      const returned=third.body.data;
      assert.equal((await request('/v1/payments/verify/'+returned.reference,returnBuyer)).status,200);
      const returnRoot='/v1/fulfilment/orders/'+returned.orderId;
      config.fulfilment.bookingEnabled=false;
      for(const step of ['accept','pack','ship']){
        const response=await request(returnRoot+'/'+step,merchantUser,'POST',step==='ship'?{carrier:'Test Carrier',trackingCode:'TRACK-2'}:{});
        assert.equal(response.status,200,JSON.stringify(response.body));
      }
      assert.equal((await request(returnRoot+'/deliver',ops,'POST',{deliveryEvidenceUrl:'https://example.invalid/private'})).status,200);
      const returns='/v1/customer-care/returns';
      const ticket=await request(returns,returnBuyer,'POST',{orderId:returned.orderId,reason:'Delivered item is damaged'});
      assert.equal(ticket.status,201,JSON.stringify(ticket.body));
      const returnId=ticket.body.data.id;
      assert.equal((await request(returns+'/'+returnId+'/decision',merchantUser,'POST',{decision:'approved',note:'Package inspected.'})).status,200);
      const version=(await request('/v1/admin/returns/'+returnId,ops)).body.data.record.version;
      assert.equal((await request(returns+'/'+returnId+'/received',ops,'POST',{note:'Returned item received.'},id(),{'If-Match':version})).status,200);
      const [review]=await query(sql`select * from admin_refund_reviews where return_id=${returnId}`);
      const release=(actor:string)=>request('/v1/admin/refunds/'+review.id+'/review',actor,'POST',
        {note:'Reviewed the return receipt.'},id(),{'If-Match':String(review.admin_version)});
      assert.equal((await release(ops)).status,409);
      await db.execute(sql`insert into user_roles(user_id,role) values(${moderator},'finance_reviewer')`);
      const decision=await release(moderator);
      assert.equal(decision.status,200,JSON.stringify(decision.body));
      create.mock.restore();
      t.mock.method(PaystackClient,'createRefund',async(transaction:string,amount:number,reference:string)=>{
        assert.equal(transaction,returned.reference);
        assert.equal(amount,20000);
        return {transaction:{reference:transaction},amount,reference,status:'processed',currency:'NGN',id:43};
      });
      assert.equal(await processRefund(),true);
      const returnedOrder=(await request('/v1/orders/'+returned.orderId,returnBuyer)).body.data;
      assert.equal(returnedOrder.status,'refunded');
      assert.equal(returnedOrder.refund.status,'successful');
      assert.equal(returnedOrder.shipment.deliveryEvidenceUrl,undefined);
      assert.equal((await balance()).availableMinor,18750);
      const orderNumber = receipt.orderNumber;
      const rows = await reconcileCosts('2000-01-01', '2100-01-01', [{orderNumber, courierCostMinor: 310000, paymentFeeMinor: 500}]);
      const result = rows.find(row => row.orderNumber === orderNumber)!;
      assert.equal(result.reconciliation, 'delivery_difference');
      assert.equal(result.contributionBeforeOtherCostsMinor, '738');
      assert.equal(result.merchantProceedsMinor, '18750');
      const missing = await reconcileCosts('2000-01-01', '2100-01-01', []);
      assert.equal(missing.find(row => row.orderNumber === orderNumber)?.contributionBeforeOtherCostsMinor, null);

    });
    await t.test('Pickup changes are private, repeatable and invalidate stale courier links', async () => {
      const route = `/v1/vendor/merchant/${merchant}/pickup`;
      assert.equal((await request(route, outsider)).status, 403);
      const original = (await request(route, merchantUser)).body.data;
      assert.equal(original.saved, false);
      assert.equal(original.linked, true);
      assert.equal(original.details.state, 'Lagos State');
      const details = { address: '14 Market Road', state: 'Abuja FCT', lga: 'Bwari', landmark: 'Gate B',
        dispatchContactName: 'Ada Musa', dispatchContactPhone: '0803 456 7890' };
      const save = (version: number, values = details, actor = merchantUser) =>
        request(route, actor, 'PUT', { version, details: values });
      assert.equal((await save(0, { ...details, dispatchContactPhone: '123' })).status, 400);
      assert.equal((await save(0, details, outsider)).status, 403);
      await db.execute(sql`insert into merchant_members(merchant_id,user_id,role) values(${merchant},${buyer},'staff')`);
      assert.equal((await request(route, buyer)).status, 200);
      assert.equal((await save(0, details, buyer)).status, 403);
      const first = await save(0);
      assert.equal(first.status, 200, JSON.stringify(first.body));
      assert.deepEqual(first.body.data, { saved: true, linked: false, version: 1,
        details: { ...details, dispatchContactPhone: '+2348034567890' } });
      const overview = (await request(`/v1/vendor/merchant/${merchant}/overview`, merchantUser)).body.data;
      assert.equal(overview.merchant.address, 'Test address');
      assert.equal(JSON.stringify(overview).includes(details.landmark), false);
      await db.execute(sql`update delivery_pickups set address_code=321 where merchant_id=${merchant} and version=1`);
      assert.equal((await save(0)).body.data.linked, true);
      const changed = { ...details, dispatchContactPhone: '08031234567' };
      assert.equal((await save(0, changed)).status, 409);
      assert.equal((await request(route, merchantUser)).body.data.linked, true);
      assert.equal((await save(1, changed)).body.data.linked, false);
      assert.equal((await request(route, merchantUser)).body.data.version, 2);
      const rows = await db.execute(sql`select metadata from audit_events where action='merchant.pickup_updated' and resource_id=${merchant}`);
      assert.equal(rows.length, 2);
      assert.equal(JSON.stringify(rows).includes('Gate B'), false);
      const newMerchant = id();
      await db.execute(sql`insert into merchants(id,slug,business_name,contact_email,contact_phone,state,lga,address)
        values(${newMerchant},'new-pickup','New store','new@example.invalid','08000000000','Ogun','Ifo','25 Oja Road')`);
      await db.execute(sql`insert into merchant_members(merchant_id,user_id,role) values(${newMerchant},${merchantUser},'manager')`);
      const firstRoute = `/v1/vendor/merchant/${newMerchant}/pickup`;
      const empty = (await request(firstRoute, merchantUser)).body.data;
      assert.equal(empty.saved, false);
      assert.equal(empty.linked, false);
      const registered = await request(firstRoute, merchantUser, 'PUT', { version: 0, details });
      assert.equal(registered.status, 200, JSON.stringify(registered.body));
      assert.equal(registered.body.data.version, 1);
      assert.equal(registered.body.data.linked, false);
    });
    await t.test('Merchant parcel corrections use checkout measurement rules and preserve other listing data', async () => {
      const listRoute = `/v1/catalog-management/merchant/${merchant}/products`;
      const route = `/v1/catalog-management/products/${product}`;
      const listing = async () => (await request(listRoute, merchantUser)).body.data.find((p: any) => p.id === product);
      await db.execute(sql`update products set weight_kg=-1, dimensions_cm='12 x 0 x 4' where id=${product}`);
      const before = await listing();
      assert.deepEqual(before.packedMeasurements, { weightKg: null, dimensionsCm: null });
      const patch = { weightKg: 0.55, dimensionsCm: '12.5 × 8 × 4 CM', expectedVersion: before.adminVersion };
      const commandKey = id();
      const saved = await request(route, merchantUser, 'PATCH', patch, commandKey);
      assert.equal(saved.status, 200, JSON.stringify(saved.body));
      assert.equal(saved.body.data.status, 'draft');
      assert.deepEqual((await request(route, merchantUser, 'PATCH', patch, commandKey)).body, saved.body);
      assert.equal((await request(route, merchantUser, 'PATCH', { ...patch, weightKg: 1.2 })).body.error.code, 'PRODUCT_CHANGED');
      const after = await listing();
      assert.deepEqual(after.variants, before.variants);
      assert.equal(after.basePriceMinor, before.basePriceMinor);
      assert.deepEqual(after.packedMeasurements, { weightKg: 0.55, dimensionsCm: [12.5, 8, 4] });
    });
  });
});
