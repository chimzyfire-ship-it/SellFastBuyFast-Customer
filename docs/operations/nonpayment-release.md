# Non-payment production release

Payments remain the last release phase. This deployment does not activate checkout, contact Paystack, dispatch refunds, release escrow, or send payouts. Existing payment-confirmed records can progress through fulfilment, delivery, returns and disputes. Isolated tests supply the payment-confirmed starting state; there is no public endpoint that fakes payment or inserts demonstration orders.

## Deployed surfaces

- Core API: https://sell-fast-buy-fast-core-api.vercel.app
- Admin: https://sell-fast-buy-fast-admin.vercel.app
- Vendor and hosted account recovery: https://www.sellfastbuyfast.com

The Expo source has matching account-confirmation/recovery fixes; these reach installed customer apps only through the next mobile build/update. No mobile binary was published in this release.

## Operations

Migrations 7–9 add persistent admin operations, safe read models, private evidence buckets and task leases. The linked database already had migrations 1–6. Migration preflight found no duplicate active disputes.

A single Supabase Cron task invokes the authenticated Core API maintenance endpoint every minute. Its credential lives in Supabase Vault and Vercel environment settings. PostgreSQL leases prevent overlapping maintenance runs; cancelled/expired reservations return stock once, and scheduled campaign visibility is also checked at read time. An optional dedicated worker uses the same lease. Shutdown waits for the current task before closing the pool.

The endpoint performs bounded non-payment work only. Financial workers and the explicit order-completion endpoint remain disabled through `ADMIN_FINANCE_ENABLED=false` and `PAYMENT_MODE=mock`.

- `/health` checks process liveness.
- `/ready` returns 200 only when the admin schema is readable and maintenance has succeeded within ten minutes. It returns 503 when the runner has not started, failed, or become stale.
- `/internal/operations/run` requires a constant-time checked server-only bearer secret; user tokens do not grant access.
- Admin service status includes maintenance health. Monitor this, failed/exhausted invitation outbox events, Vercel function errors and Supabase Cron/HTTP failures. A failed network invocation is retried by the next minute's schedule; expired leases recover after five minutes.

Do not run the financial workers from an external scheduler before the dedicated payments release. Maintenance does not acknowledge unrelated outbox events as delivered.

Supabase Cron/pg_net is used within the existing infrastructure; no new queue platform or paid worker host is required. Platform references: [Supabase scheduling](https://supabase.com/docs/guides/functions/schedule-functions), [Supabase Cron](https://supabase.com/docs/guides/cron), [Vercel function and cron execution](https://vercel.com/docs/cron-jobs/manage-cron-jobs).

## Authentication and external services

Supabase email confirmation remains enabled and authenticator enrollment is enabled. Production redirects point to deployed HTTPS pages instead of localhost. Customer and vendor password recovery now calls Supabase and completes on `/account-access.html`. Recovery tokens are removed from the address bar, kept out of persistent browser storage, and never logged. The new password is submitted to Supabase; there is no simulated success or default account password. Signup uses confirmation links, and the optional email-code screen verifies real codes instead of accepting arbitrary digits.

The linked Supabase project did not have custom SMTP configured. Before public onboarding, supply a verified sender and SMTP credentials through the deployment environment. The API's `ADMIN_SMTP_URL` and `ADMIN_MAIL_FROM` control staff invitation delivery; Supabase Auth needs its own SMTP configuration using the selected email provider. Do not treat Supabase's default development email service as verified production delivery. No test emails were sent.

The owner's explicitly designated account has now been provisioned with security and operations administrator roles. Password sign-in and the production admin identity endpoint were verified; MFA remains required. Provisioning is recorded in the audit history. Passwords are never stored in this repository. Subsequent staff access is handled by the portal with MFA, invitation expiry and revocation protections.

Carrier delivery callbacks require HMAC-SHA256 over the raw body and a configured carrier key. The carrier must match the carrier recorded on the shipment. Delivery timestamps cannot precede dispatch or be in the future. Callbacks are replay-safe and require delivery evidence. Merchant actors cannot mark their own shipment delivered. The actual carrier partner must be selected and its callback adapter verified against that partner's payload/signature contract. No courier booking, label generation or automatic tracking ingestion from an unnamed provider is claimed.

## Non-payment lifecycle verification

The integration suite applies all migrations to isolated PostgreSQL and exercises actual HTTP routes. It covers:

- deferred checkout creates neither orders nor stock reservations;
- only the owning vendor (or appropriately authorized staff) accepts, packs and ships;
- stages cannot be skipped; repeated accepted requests do not duplicate milestones;
- unauthorized users cannot view another buyer's order;
- invalid signatures and a different shipment carrier cannot record delivery;
- repeated delivery callbacks produce one delivery notification;
- buyer return creation locks the order correctly, follows the persisted protection deadline, and rejects duplicate active returns;
- vendor approval and admin receipt create a durable refund review without moving money;
- cancellation and expiry return reserved stock exactly once;
- protected maintenance, lease exclusion, failure recording and readiness.

Return-window calculations use the deadline saved at delivery, so later configuration changes do not shorten an existing buyer's window. Evidence buckets remain private. Paid cancellation and any refund settlement stay in the dedicated payments acceptance scope.

Verified on 2026-09-06: 41 backend tests, 55 admin tests, four recovery-page tests, TypeScript build, compilation of the modified customer authentication screens, and a full Expo web export passed. The exported shopper bundle was checked for configured server credentials; none were included. Live API/portal/public-configuration/CORS checks passed, and `/ready` reported a healthy scheduled-maintenance heartbeat. No live payment transactions, test orders, emails, or arbitrary staff grants were made. The designated owner administrator was subsequently provisioned with explicit authorization.

## Repeatable commands

From the repository root:

```sh
npm ci --prefix services/core-api
npm --prefix services/core-api run build
npm --prefix services/core-api test
npm --prefix admin-portal run check
npm --prefix admin-portal test
node services/core-api/scripts/inspect-infrastructure.mjs
node services/core-api/scripts/migrate.mjs --dry-run
```

The release check compares every SQL version and name with the linked database. It fails if history is unavailable, a local migration is missing, or a remote version is unexpected. Use the operations database connection for that project. Keep it outside version control. In a separate worktree, supply the same connection through the environment.

For an authorized release, inspect the SQL and preview, then run `node services/core-api/scripts/migrate.mjs --apply`. This previews, applies without Vault changes, verifies recorded versions and runs a final preview. Only include `--include-all` after reviewing an older missing version and its dependencies. Check the affected schema, permissions and worker before closing the release. Use `node services/core-api/scripts/migrate.mjs --check` for the read-only history check alone.

After reviewing the target and output, deploy with the existing linked Vercel projects. `configure-release.mjs` previews environment names; `--apply` writes the reviewed settings. It preserves locally generated secrets in the ignored `.operations.secrets.local` file. Protect/back up this file or preserve equivalent secrets in the deployment secret manager; do not rotate them on every deployment. Configure the platform with `configure-platform.mjs auth --apply` and `configure-platform.mjs scheduler --apply`. These scripts are specific to the three URLs above.

`check-release.mjs` verifies deployed routes, public configuration, auth denial, CORS and readiness. `check-scheduler.mjs` verifies the persisted scheduled task and a successful execution. Neither creates users or marketplace test data. `check-release.mjs --run-maintenance` is an explicitly authenticated operational invocation, not a read-only check.

A source CI workflow runs the backend build, isolated PostgreSQL tests and portal checks on pull requests and main/master updates. It does not deploy or apply live migrations automatically.

For an application rollback, restore the previous Vercel deployment and keep the additive migrations in place. Do not drop operational/audit tables to roll back application code. Pause the named Cron task if a runner release must be disabled, then verify lease/readiness state before resuming.

## Delivery quote pilot

Apply the delivery quotes and merchant delivery setup migrations in order before deploying the API. A merchant can complete Delivery setup without a provider key. Configure the server with a Shipbubble sandbox key in `SHIPBUBBLE_API_KEY`. For a signed-in shopper to try courier quotes while payments are deferred, build Expo with `EXPO_PUBLIC_DELIVERY_MODE=shipbubble` and `EXPO_PUBLIC_PAYMENT_MODE=mock`. The default guest demo uses a labelled sample fee. Paystack-mode checkout always requires a server quote.

Have the merchant owner or manager confirm their collection point and dispatch phone in **Delivery setup**. Read the saved details and version from the private `delivery_pickups` row. Verify those exact details in the Shipbubble account used for quotes. Link the returned Nigerian address code with a parameterized update, `UPDATE delivery_pickups SET address_code = $1 WHERE merchant_id = $2 AND version = $3 AND details IS NOT NULL RETURNING merchant_id`. If zero rows return, read the current details and repeat verification. A changed pickup clears the previous link. Map each supported catalogue category ID to a Shipbubble package category ID in `delivery_package_categories`. A subcategory inherits its parent's mapping unless it has its own. Both tables are server-only. [Address validation](https://docs.shipbubble.com/api-reference/addresses/validate-address-global) · [Package categories](https://docs.shipbubble.com/api-reference/package-categories)

Use **Delivery setup → Parcel measurements** to correct pilot listings with missing or invalid measurements. A published listing returns to draft when corrected and needs catalogue approval again. The quote assumes items fit in one parcel, stacked on their largest face. Use items that fit that packing method. The API accepts one provider package category per parcel, selects the lowest customer-facing NGN pickup rate returned, and keeps it for 15 minutes. The provider request token and service selection stay on the server for subsequent booking work. Applying a quote at checkout does not book or charge for a shipment. [Rate contract](https://docs.shipbubble.com/api-reference/rates/request-shipping-rates)

## Checkout pricing and receipts

Apply `20261206000001_order_pricing.sql` before deploying the API. Existing orders retain their original amounts. A pending order without a pricing snapshot needs a fresh checkout before payment can be initialized.

The supported model uses VAT-inclusive selling prices, buyer-paid courier delivery held for the courier, and a merchant commission on gross merchandise excluding delivery. Commission is rounded per order line and includes any VAT on the commission. Commission VAT is split from earned revenue when escrow clears. Before enabling payment, Finance and the Nigerian tax adviser must confirm this basis, the goods and platform invoice issuers, delivery treatment, and the applicable classifications. If the approved basis differs, change the implementation before enabling it.

Apply `20261206000002_listing_pricing_rules.sql` before releasing the pricing controls. In the operations portal open **Settings → Pricing and tax**. Set the marketplace commission and the approved delivery and commission VAT rates. Use **Supplier and category rules** to assign a reviewed goods treatment. Clearing the optional product ID applies it to future uploads for the selected supplier and category. Leave uncertain items in review and use an item-specific exception for mixed assortments. Preview before confirming. A scheduled version takes effect by database time without a worker or redeployment.

Until a dashboard marketplace policy takes effect, the fallback Core API settings are `PRICING_POLICY_VERSION`, `PLATFORM_COMMISSION_BPS`, `DELIVERY_INCLUDED_VAT_BPS`, and `COMMISSION_INCLUDED_VAT_BPS`. Keep the signed decision with the referenced version. A basis point is 0.01%. Legacy `product_vat_rates` rows remain readable. Manage new classifications through the dashboard. An explicit zero records an approved zero amount; a missing classification blocks live checkout. Keep the classification rationale with the approval. Apply policy changes to each API instance and obtain a new quote. An old order without a tax snapshot shows its original total with no VAT assertion. The shopper's payment receipt is proof of a verified payment. Statutory invoicing by the approved issuer is a separate release requirement.

### Launch commercial decision, 6 December 2026

Use a 7% merchant commission on completed merchandise sales, excluding delivery. The quoted commission includes applicable VAT on the platform fee. Show merchants the deduction and proceeds before listing. Buyers pay the displayed merchandise price plus the confirmed courier quote. The platform absorbs the processor fee. Review contribution by category after settlement before changing the merchant rate or funding delivery promotions.

The production database applied migration `20261206000001` on 6 December 2026. The post-deployment check found eight published products and zero classifications. The commercial rate is a launch decision; activating it for collections also requires the verified tax and provider configuration described above.

### Reconcile a cohort of orders

Build the Core API. With read-only database credentials, run `node services/core-api/scripts/reconcile-order-costs.mjs YYYY-MM-DD YYYY-MM-DD statement.json`. The dates select a cohort by order creation time, from midnight UTC through the exclusive end date, up to 31 days. Repeat after settlement and completion. Normalize actual courier invoices and processor settlement fees into one JSON row per order, for example:

```json
[{"orderNumber":"ORDER-FROM-STATEMENT","courierCostMinor":300000,"paymentFeeMinor":44500}]
```

Use integer kobo, combine charges for the same order, and leave unknown amounts null. The report identifies missing costs, delivery differences, and statement rows outside the paid cohort. Completed orders show merchant proceeds and commission net of fee VAT, plus the delivery difference, less the actual processor fee. Payout costs, support, promotions and later losses still need to be deducted. Category IDs are saved at checkout; keep mixed-category orders together to avoid counting an order's fixed costs twice. Use the report to investigate and book the actual courier settlement against the collections payable account. Legacy orders retain their original delivery accounting.

### Private phone acceptance

On each physical platform use a fresh test buyer, the installed shopper build, and the staging mail sender. Sign up, close the app to read the confirmation, verify the email, tap **Open the shopper app**, and sign in. Repeat with password recovery, including an expired link. Add a variant, save an item and an address, terminate and reopen the app, switch buyers, then return to the first buyer. Verify each buyer's bag, saved items and address selection. Compare the reviewed kobo breakdown with the provider sandbox amount, order details, support view and exported PDF. Record the build, order reference, platform and actual outcomes in the release evidence.
