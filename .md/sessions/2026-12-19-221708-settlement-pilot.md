# Marketplace settlement and courier pilot

Implemented the V1 purchase and exception paths on `feat/marketplace-settlement`, based on main 2e45e59 in the adjacent SellFastBuyFast-settlement worktree. Existing edits in the original marketplace worktree are intact.

## Changes and decisions

- Restore committed units on paid cancellation once. Hold late payments apart from merchant earnings. Reuse an open payment session. Added staff approval, Paystack refund submission and reconciliation, buyer updates and double-entry settlement. The pilot uses full cancellation refunds and merchandise-only return refunds, subject to approval.
- Added owner bank resolution and recipient confirmation, masked account storage for new recipients, ledger-based withdrawal UI, payout retry and reversal handling. Staff still check the beneficiary and approve transfers.
- Automatic Shipbubble booking is optional. Packing queues a label, polling confirms pickup and staff record delivery evidence before the protection window starts. A lost booking response requires operator review. Reverse logistics remains support-assisted.
- Added optional SMS signup, email linking for checkout, merchant agreement acceptance and availability filtering across stale recommendation pages. See the [pilot instructions](../../docs/operations/settlement-pilot.md).
- Migration 20261219000001 supports cancellation reviews, provider jobs, agreements and phone-only profiles. Deploy the matching portal and API with the published agreement configured.

## Local checks

All 185 automated tests passed locally (62 API, 70 admin, 46 vendor and 7 shopper). Portal syntax and whitespace checks passed.

- The API build and isolated PostgreSQL lifecycle checks covered paid cancellation, delivery proof, wrong-owner access, duplicate requests, provider timeouts, mismatches, returns, and failed and reversed payouts. The first larger fixture hit the checkout rate limit. Separated the return buyer without changing request limits.
- Android, iOS and web Expo exports passed with the provider options enabled and isolated configuration. The 375-pixel Chrome check used the portal payout form and simulated API responses for account verification, kobo conversion and lost-response retries.

## Provider and deployed checks

The linked environment is production. Supabase denied the migration preview with 403 and the Auth email configuration check returned 401. No migration, deployment, public PR, payment, booking, payout, refund, SMS or email was sent. No physical device was used. Local provider configuration is incomplete. No existing hosted stock was changed.

## Next step

Review through a PR with GitHub validation. With staging access, confirm migration history, apply and verify the migration, supply approved agreement and finance rules, configure SMTP, SMS and sandbox providers, then exercise one stocked merchant and delivery route on physical phones. Verify worker health and exceptions before a real-money pilot.
