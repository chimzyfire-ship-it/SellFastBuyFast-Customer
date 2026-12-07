---
name: deploy-supabase-migrations
description: Release and verify SellFastBuyFast Supabase migrations. Use when a task adds a migration, when shipping a database-backed feature, or when checking for pending production migrations.
---

# Deploy Supabase migrations

When completing an authorized release, carry the migrations through production verification. The marketplace CI workflow tests migrations against an isolated database. Production application is a separate step.

1. Confirm the linked project and environment. Use the configured credentials without displaying them. Review the ordered SQL and test it against the earlier schema. Check any prerequisite migration, backfill, table-level lock, or compatibility requirement relevant to the actual changes.
2. Preview with `supabase db push --remote --skip-vault --dry-run`. Compare the listed versions with the task and the remote migration history. Investigate unexpected versions or drift before applying. Keep migrations that depend on one another in order.
3. Apply the reviewed migrations with `supabase db push --remote --skip-vault --yes` when production deployment is authorized. For additive or backward-compatible migrations, apply before deploying application code that requires them. Coordinate changes that remove or rename data with the application rollout.
4. Recheck remote migration history and verify the actual tables, constraints, permissions, or backfill outcomes with read-only checks. Run the affected release smoke check where feasible. Report the environment and applied versions. If access, authorization, or verification blocks completion, state the blocker and the outstanding versions.

For application rollback and operational smoke checks, see [the release runbook](../../../docs/operations/nonpayment-release.md).
