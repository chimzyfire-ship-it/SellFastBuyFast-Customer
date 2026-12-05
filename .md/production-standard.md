# SellFastBuyFast production standard

Apply this standard to every feature across the shopper app, merchant and operations portals, APIs, data, and integrations.

- Start with the person doing the work. Trace what the shopper, merchant, or operator needs to finish the task, including who takes over when something fails.
- Design for use in Nigeria. Where relevant, accept Nigerian phone formats, use state and LGA with street details and landmarks, keep money in integer kobo, and label the units and times people see. Verify actual coverage and service availability before promising them.
- Keep everyday tasks smooth on mobile and on intermittent connections. Preserve input on recoverable failures, make retry safe, and show success only after the responsible system confirms it.
- Choose the simplest design that handles current needs and credible growth. Reuse the project's conventions, bound expensive work, and introduce infrastructure or abstractions when a concrete requirement justifies them.
- Protect real accounts and existing records. Enforce permissions at the API, keep private operational details out of public responses and logs, and account for concurrent edits, duplicate requests, and data from older versions.
- Verify changes through the entry points people use. Exercise the failure most likely to hurt a real user and check that existing workflows still work. In handoffs, distinguish what ran locally, what a provider confirmed, and what was deployed or piloted.
