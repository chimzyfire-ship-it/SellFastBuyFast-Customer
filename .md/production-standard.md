# SellFastBuyFast production standard

Apply this standard to every feature across the shopper app, merchant and operations portals, APIs, data, and integrations.

- Start with the person doing the work. Trace what the shopper, merchant, or operator needs to finish the task, including who takes over when something fails.
- Design for use in Nigeria. Where relevant, accept Nigerian phone formats, use state and LGA with street details and landmarks, keep money in integer kobo, and label the units and times people see. Verify actual coverage and service availability before promising them.
- Keep everyday tasks smooth on mobile and on intermittent connections. Preserve input on recoverable failures, make retry safe, and show success only after the responsible system confirms it.
- Choose the simplest design that handles current needs and credible growth. Reuse the project's conventions, bound expensive work, and introduce infrastructure or abstractions when a concrete requirement justifies them.
- Protect real accounts and existing records. Enforce permissions at the API, keep private operational details out of public responses and logs, and account for concurrent edits, duplicate requests, and data from older versions.
- Verify changes through the entry points people use. Exercise the failure most likely to hurt a real user and check that existing workflows still work. In handoffs, distinguish what ran locally, what a provider confirmed, and what was deployed or piloted.

## Merge and release checks

- Merge through a pull request that is up to date with `main` and has passed the GitHub Actions `validate` job. It builds the Core API and shopper bundles and runs the API and portal checks.
- Put backend regression tests under `services/core-api/src` with the suffix `.test.ts` so `npm --prefix services/core-api test` discovers them. When fixing a recurring failure, add the smallest test that would have caught it.
- For changes to stock, money, or access, test the affected failure through the API. Examples include two buyers reserving the final unit, a repeated payment callback crediting a merchant once, and one merchant requesting another merchant’s records. For migrations that change existing records, exercise the migration with representative rows in the previous format.
- Use simulated providers in pull requests. Before enabling or releasing a provider integration, verify the affected journey in staging with sandbox credentials. After deployment, run the [release and worker checks](../docs/operations/nonpayment-release.md#repeatable-commands).
