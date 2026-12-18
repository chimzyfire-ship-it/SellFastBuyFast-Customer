# 18 December 2026 · Marketplace readiness and Buy now

Branch `fix/shopper-buy-now` starts from `origin/main` at b3d47de. The original `feat/marketplace-experience` checkout had outstanding edits and an older UI. Those edits were kept separate. This session also added the session note rule to AGENTS.md.

## What can be tested

The product and fulfilment flows are ready for development tests. A complete shopper purchase that shows up for the merchant and operations team still needs a shared test environment and payment and shipping setup.

- The shopper calls the Core API. The vendor proxy uses VENDOR_API_URL and the admin portal uses ADMIN_API_URL. The local portal launcher uses localhost and forces mock payments. The local shopper configuration points at the hosted API. Point all three at the same staging API and Supabase project before a shared test.
- The hosted API returned HTTP 200 for health, readiness, products and categories. The worker reported healthy. The catalogue returned 434 products and 136 categories. Readiness alone does not verify payment processing.
- The shopper defaults here to mock payment. The demo builds a local order in PaystackPaymentScreen.js. The Core API rejects checkout in mock mode in orders.router.ts. There is no shared demo order, inventory reservation, merchant sale or payout.
- Shipbubble address validation and rates exist in deliveryQuote.ts. A read-only check using the portal launcher's database configuration found 434 published products, zero linked pickups and zero package category mappings. The root .env database login alone failed. The local product_watches table proposed in the separate workspace migration was absent from that database.
- Updating a pickup clears its provider code. Link the verified address and map a category as described in [the operations guide](../../docs/operations/nonpayment-release.md). Use valid packed dimensions and weight. The API saves a quote for 15 minutes. It does not book a shipment. Merchant dispatch accepts carrier and tracking details. The signed event endpoint still needs verification against the chosen carrier's payload and signature.

## Next test

1. Use one staging merchant, one in-stock variant, one buyer and one operator. Submit and approve a product, then check the shopper sees its price and stock.
2. Before contacting carriers, exercise the demo UI and the isolated API lifecycle tests. For a shared purchase without carrier access, the smallest missing piece is a staging-only simulated quote with Paystack test mode. Keep production checkout closed to simulated quotes.
3. For provider testing, obtain Shipbubble sandbox access, link one pickup and category and test one Nigerian route. Confirm coverage, delivery fees, failed pickups, proof of delivery and returns. Decide whether to book manually for the pilot or implement provider booking and tracking.
4. Configure test payment keys, callbacks, pricing and taxes. Verify one order ID across the three interfaces, stock changes once on retries, and cancellation releases stock. Test dispatch, delivery evidence, returns, refunds and payout reconciliation before a real-money pilot.

No deployment, migration, provider booking, payment, refund or payout was performed. No signed-in three-interface test was run.

## Shopper finding and changes

Only seven of the 434 hosted products had an available variant and an active shopping option at the time of the check. All 24 products on the first recommended page were sold out. The product page intentionally replaces the purchase controls when unavailable. Search for “iPhone” and choose the in-stock iPhone 15 pro-max (white) while it remains available.

- Home now requests in-stock recommendations on every page. The API regression test covers an approved stocked listing and excludes listings with no stock. The hosted API returned 404 for /v1/catalog/collections and ignored the stock filter during this check. Verify the deployment matches main before relying on the Home feed.
- Buy now is in the fixed footer and next to the quantity subtotal. With an empty bag it starts checkout. With existing items it adds the selection and opens bag review. Add to bag and merchant conflict checks remain in place.
- A 375 × 720 Chrome run used the web export, guest mode and a test Lagos address. The hosted API blocked the temporary localhost origin via CORS, so the browser test relayed public catalogue GETs through the test harness. Confirm the intended web origin is allowed in staging. No production access rules changed.
- The guest flow reached “Demo checkout complete” through product search, Buy now, address, delivery, order review and Complete Demo Payment. This validates the simulated UI only. Native devices were not exercised.

## Verification on the PR branch

The Core API build, portal syntax checks, git diff check and Expo Android, iOS and web exports passed. All 177 automated tests passed locally across the API (60), admin portal (66), merchant portal (46) and shopper (5). The isolated HTTP and SQL tests covered approval, order ownership, retry safety, delivery evidence, stock release and returns with simulated providers. Chrome also completed the inline Buy now path and an existing-bag checkout. The original working tree separately passed 187 tests before the PR changes.

The pull request targets main and is left for the owner to merge after GitHub validation. The original working tree still contains the older shopper code. Use the PR branch to test these changes.
