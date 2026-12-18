# SellFastBuyFast

A curated Nigerian marketplace with an Expo shopper app, an Express Core API, and Supabase PostgreSQL/Auth. Live payments are intentionally deferred behind an explicit configuration boundary until the dedicated payment module is implemented and sandbox-tested.

## Official Repository Ecosystem

| Surface | Repository | Stack | Description |
| :--- | :--- | :--- | :--- |
| **Customer App** | [SellFastBuyFast-Customer](https://github.com/chimzyfire-ship-it/SellFastBuyFast-Customer) | Expo / React Native | Shopper discovery, bag, multi-step checkout & tracking. |
| **Admin Portal** | [SellFastBuyFast-Admin](https://github.com/chimzyfire-ship-it/SellFastBuyFast-Admin) | Static web app | Role-aware operations frontend and persistent admin API; deployment and provider acceptance remain separate. |
| **Vendor Portal** | [SellFastBuyFast-Vendor](https://github.com/chimzyfire-ship-it/SellFastBuyFast-Vendor) | Static web app | Authenticated merchant catalogue, fulfilment, returns, profile, and verification workspace. |

---

## Architectural Documentation

Full system specifications, domain models, and financial integrity rules are maintained in [`docs/`](docs/):

- [Project-wide production standard](.md/production-standard.md)
- [Architecture Index & Overview](docs/README.md)
- [Backend, Database & Infra Strategy](docs/architecture/backend-database-and-infrastructure-strategy.md)
- [System Architecture & Boundaries](docs/architecture/system-architecture.md)
- [Data Model & Authorization](docs/architecture/data-model-and-authorization.md)
- [Financial Domain & Ledger Rules](docs/architecture/financial-domain.md)
- [Product Scope (v1)](docs/product/v1-scope.md)
- [Screen Routing & State Inventory](docs/product/screen-routing.md)
- [Delivery Roadmap](docs/roadmap/delivery-roadmap.md)

---

## Development Setup

```bash
# Shopper app
npm install
npx expo start

# Core API
cd services/core-api
npm install
npm run dev

# In a second terminal, run background jobs
npm run dev:worker
```

Copy `.env.example` into your local environment and set the Supabase, database, API URL, and CORS values. Keep `PAYMENT_MODE=mock` and `EXPO_PUBLIC_PAYMENT_MODE=mock` until the separate payment integration phase. Apply the migrations in `supabase/migrations/` to the intended Supabase project before starting the API. On a physical device, `EXPO_PUBLIC_API_URL` must use your computer's reachable LAN address rather than `localhost`.

In mock payment mode, checkout is deliberately unavailable and the Core API rejects it before creating an order or reserving inventory. Existing Paystack integration code is dormant and can only be activated with an explicit `paystack` mode during the dedicated payment work.

The shopper app now uses authenticated Core API flows for support-ticket threads, return requests, disputes, notifications, order history, and shipment details. The Core API exposes server-controlled merchant product creation, inventory updates, submission, staff moderation, fulfilment, return decisions, and vendor workspace reads. Mock catalogue fallback remains disabled by default; set `EXPO_PUBLIC_ENABLE_MOCKS=true` only for a UI-only catalogue demo.

## Shared checkout sandbox

Run `npm run checkout:dev` from the repository root after installing the root and Core API dependencies. The command builds the shopper web app and starts all three interfaces on this computer. Wait for the three URLs in the terminal. No provider credentials or hosted database are required.

Open a fresh private browser session for each run. Use the local test password `LocalTest123!` with the accounts below. Use fictional delivery details only.

| Interface | Test email | Steps |
| --- | --- | --- |
| [Shopper](http://localhost:4182) | buyer@example.test | Sign in, select Test cotton dress, choose Buy now and add a test address. Review the ₦12,500 item and ₦4,500 delivery fee. Select Simulate payment. Copy the order number. |
| [Merchant](http://localhost:4183) | vendor@example.test | Open Fulfilment Queue, refresh and accept that order. |
| [Admin](http://localhost:4184) | admin@example.test | Open Orders & delivery and refresh. Check the same order number, ₦17,000 total and Processing status. |

Reload the shopper and open Profile → Orders. The accepted order should show Accepted. A repeated checkout for a new purchase creates a new order. The seed has ten units.

The server runs the repository migrations in an in-memory database and uses local test identities, simulated payment verification and a fixed delivery quote. The ordinary guest demo remains device-only. No external shipment, payout or payment occurs. The API and identity service use localhost ports 4180 and 4181. Stop with Ctrl+C to discard the test database. Close the private windows before restarting to discard expired sessions.

## Vendor portal

The vendor portal in `vendor-portal/` authenticates with Supabase in the browser and sends every business read or mutation through the Core API. It does not query Supabase tables directly.

```bash
cp vendor-portal/config.example.js vendor-portal/config.js
cd vendor-portal
python3 -m http.server 4173
```

Set the public Supabase URL, public anon key, and Core API URL in the ignored `vendor-portal/config.js`. Do not put a database URL, service-role key, Paystack key, or any other server secret in that file. The portal provides real catalogue/stock, product-submission, fulfilment, return-decision, business-profile, verification, and team-roster screens. Payouts, settlement balances, bank setup, refunds, and provider actions are visibly deferred until the dedicated payment module is built.

## Admin portal

The admin frontend in `admin-portal/` uses Supabase for staff authentication and the Core API for all business operations. It includes merchant and catalogue review, customer care, order exceptions, finance review, campaigns, access management, and audit views. No sample marketplace data or simulated decisions are shipped.

See [admin setup](admin-portal/README.md) and the [backend integration handoff](admin-portal/BACKEND_ENGINEER_ADMIN_HANDOFF.md). The Core API includes authenticated admin read models and commands. See [backend delivery and rollout](docs/operations/admin-operations-integration.md) for migrations, worker configuration, verification, and the deferred provider-finance boundary.

## Non-payment deployment

The API, admin portal, and vendor portal are deployed with scheduled Supabase maintenance. Payments remain disabled. See [release status, verification, and remaining service setup](docs/operations/nonpayment-release.md).
