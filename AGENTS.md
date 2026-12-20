# Working in SellFastBuyFast

Treat every feature in this repository as part of a production marketplace for Nigeria. Build for real operations, reliable growth, and a smooth experience with the simplest design that meets the need.

Read and apply the [project-wide production standard](.md/production-standard.md) when implementing, reviewing, or handing off work. Use the [product scope](docs/product/v1-scope.md) for current release boundaries.

Use the [Supabase migration deployment skill](.agents/skills/deploy-supabase-migrations/SKILL.md) when adding a migration or releasing a database-backed change. During an authorized release, apply and verify the production migrations before calling the database work complete. Review all pending app migrations on every authorized release, including earlier outstanding versions. Run `node services/core-api/scripts/migrate.mjs --check` from the current release branch and verify the affected schema and worker. A failed history check or pending SQL blocks release sign-off. Record any unresolved versions in the handoff.

## CLI session notes

At the start of each CLI work session in this project, read the latest note in `.md/sessions/` if present. Before the final handoff, create a new Markdown file there named `YYYY-MM-DD-HHMMSS-topic.md` using local time. Keep one note per session, including review-only or blocked work. Update that note if work continues.

Record the goal, branch, changes, decisions, checks and results, any deployment or PR, unresolved issues and the next concrete step. Separate local tests from provider and deployed checks. Never include credentials, personal data or raw customer records.
