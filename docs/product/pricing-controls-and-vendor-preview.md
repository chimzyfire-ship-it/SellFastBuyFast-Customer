# Product intent — pricing controls and the vendor listing preview

When a vendor selects a product category and enters a selling price in Product Studio, they should immediately see what the shopper will pay for the item, how much VAT the price includes, what SellFastBuyFast will charge, and what the vendor expects to receive. The vendor should be able to change the price and see the figures update before publishing. The eight mock listings are test data. The acceptance test for this feature starts with a new vendor listing.

## What exists today

Product Studio sends draft and variant prices to the Core API. The API applies the active marketplace policy, then the exact supplier/category rule and any product exception. An operations administrator can review unclassified submissions, preview changes, and activate or schedule versioned rules under **Settings → Pricing and tax**. Every subsequent listing from that supplier in the approved category inherits its rule. An individual exception applies only in its reviewed category. Existing item-specific VAT classifications continue to take precedence over category defaults.

Delivery is excluded from the commission base in this implementation. A change to that settlement model needs a matching ledger and receipt change. The merchant sees the next scheduled pricing change when viewing the applicable Product Studio preview.

## What the super admin controls

An authorized finance administrator should be able to open **Pricing and tax** in the super admin dashboard, see the active rules, and schedule a change without deploying code. Commercial settings include the default merchant commission, any approved category overrides, and whether commission applies to delivery. The launch decision is 7% on gross merchandise sales with delivery excluded. Commission is platform revenue before expenses. Calculating profit also requires actual processor fees and other costs.

Tax settings should record approved treatments for goods, delivery, and the platform’s commission separately. Each tax rule should identify where it applies, its rate, its effective date, and the basis for the treatment. Changing a commercial fee is a business decision. Changing a VAT rule requires a documented tax basis.

Before activation, show the administrator the old and new breakdown side by side for a sample listing. Record who activated the change, when it takes effect, and why. Notify affected merchants of commission changes before they apply.

## What the vendor sees

Place the breakdown beside the price field on desktop and directly beneath it on mobile. Lead with **Shopper item price** and **Estimated proceeds per sale**. Between them, show the included goods VAT and the marketplace commission, with any VAT included in that commission available as a detail. Keep delivery separate until an address and courier quote are available.

For example, under an illustrative 7.5% inclusive goods VAT rule and the 7% launch commission, the preview for one unit would read:

| Product Studio label | Amount |
| --- | ---: |
| Shopper item price | ₦10,750.00 |
| VAT already included in item price | ₦750.00 |
| Marketplace commission (7%) | ₦752.50 |
| Estimated merchandise proceeds | ₦9,997.50 |

Merchandise proceeds are the amount after platform commission, before the merchant’s own costs and tax remittance. The included VAT is already part of the selling price. The shopper sees ₦10,750.00 for this item throughout browsing and checkout.

## What the shopper sees

The shopper sees the item price, the quoted delivery fee, and the total they authorize. Receipts show the amount paid and any applicable VAT included in that amount. The merchant portal shows the signed-in merchant’s own commission and estimated proceeds. Authorized operations and finance staff can access the breakdown they need for reconciliation.

## How the rules reach checkout

- The Core API resolves the applicable rule from the listing’s category, relevant product details, and verified supplier status. Product Studio uses that result for each variant. Vendors supply product facts without having to choose a tax percentage.
- If the facts are insufficient, preserve the draft, show **Tax review needed** beside the price, and route the listing to operations. It becomes purchasable once its classification is confirmed. A confirmed zero amount should show the applicable treatment, such as exempt or zero-rated.
- Product Studio, checkout, receipts, merchant earnings, and support should use the same backend pricing rules and kobo rounding. Checkout saves the applied rule version and amounts with the order. A change that affects an open quote requires fresh review. Historical orders retain the terms under which they were placed.

The feature is ready when a vendor can create a new listing, change a variant price, and see the same breakdown carry through a test purchase. A second test should activate a scheduled commission change and verify both the new preview and the original order’s saved figures. An unclassified item should exercise the review path.
