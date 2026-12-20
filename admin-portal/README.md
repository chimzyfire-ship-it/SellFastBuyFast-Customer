# SellFastBuyFast Operations

Admin frontend for the existing SellFastBuyFast Core API and Supabase Auth. All marketplace reads and writes go through authenticated Core API requests. There is no demo mode, sample dataset, local business-state adapter, or direct browser database access.

The interface includes 15 role-aware workspaces, queue search/filter/sort/pagination, connected record details, review decisions, secure document access, internal notes, support replies, campaign drafts, staff invitations, session security, and current-page CSV export. See [the integration handoff](BACKEND_ENGINEER_ADMIN_HANDOFF.md) for the backend dependencies and [the read-model types](admin-contracts.d.ts).

## Customers and merchants

Use **Merchants** for store operations and **Customers** for shopper accounts. Sign-up grants a buyer role by default, including to staff and merchants. The Core API includes buyer-only accounts before their first order. Other accounts appear under Customers when they have an order as a buyer, a support ticket, a purchase restriction or an account deletion request. Merchant reviewers can follow store links on these profiles. Names and email addresses do not determine account type.

The status tabs count all matches for the current search. Export CSV includes only the current page and reports order value in kobo. Select an order count to open that shopper’s orders, or open the profile to see the five most recently updated orders. Use **Work queue** to review outstanding requests and **System health** to check the service status reported by the Core API.

## Local setup

```sh
cd admin-portal
cp config.example.js config.local.js
# Set the three public values in config.local.js.
npm start
```

Open `http://127.0.0.1:4174`. There is no dependency installation or build step. The Supabase browser client is vendored from the workspace's installed `@supabase/supabase-js` 2.109.0 package, with its license in `lib/`. The portal serves its identity client and Plus Jakarta Sans fonts locally. See the [font license](assets/fonts/LICENSE_FONT).

A configured Supabase account alone does **not** open the workspace: `GET /v1/admin/me` must return verified staff roles. The Core API implements the `/v1/admin` router. Apply the admin database migrations and configure the API and worker before connecting the portal. See [backend delivery and rollout](../docs/operations/admin-operations-integration.md).

## Deployment

Deploy this directory as a static Vercel project with its included runtime configuration function. Set `ADMIN_API_URL`, `ADMIN_SUPABASE_URL`, and `ADMIN_SUPABASE_ANON_KEY` in that project's environment. These are public browser settings. Do not use service-role keys or payment/database credentials.

Configure the portal origin in Core API `CORS_ORIGINS` and in the Supabase Auth redirect allowlist. Supabase password recovery uses PKCE and returns to the portal's root URL. Require HTTPS outside localhost. Configure the backend to accept `Authorization`, `Content-Type`, `Idempotency-Key`, and `If-Match`; expose `X-Request-ID`. Require MFA server-side for protected staff operations.

No deployment or live business mutation is performed by the frontend development workflow.

## Verification

```sh
npm run check
npm test
```

Tests cover contracts, role boundaries, safe formatting, API headers and failures, all workspace rendering paths, decision dialogs, and retry/conflict handling. Isolated test harnesses are confined to `tests/` and are not loaded by the product. For a browser walkthrough, use the [shared checkout sandbox](../README.md#shared-checkout-sandbox). It provides simulated sign-in, payment and delivery rates with an isolated database.

1. Complete the shopper checkout and accept the order in the merchant portal.
2. In the admin overview, check the order total and open the recent order. Check Items & delivery, the linked listing, the merchant and the customer.
3. Add an internal note and assign the order. Open a support ticket from the shopper account and verify that only the public reply reaches the shopper.
4. Check the work queue, search with Ctrl or Command + K, and filter and export the orders page. Overview counts follow the current staff permissions. Times and calendar days use West Africa Time.

The Vercel deployment excludes tests, handoff documents, and local configuration files.

Production deployment (2026-09-06): https://sell-fast-buy-fast-admin.vercel.app. The Core API and migrations are deployed and scheduled maintenance is healthy. [Current release status](../docs/operations/nonpayment-release.md) identifies the owner-admin setup status and remaining email-provider and carrier configuration.
