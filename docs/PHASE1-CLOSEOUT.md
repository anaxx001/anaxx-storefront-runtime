# Phase 1 closeout — shared storefront runtime

Status: CLOSED for Phase 1 scope. Preview only, not a production deployment.

## What the runtime supports
- One app serving every store; tenant resolved by path `/s/<slug>` and by
  `?store=<slug>&preview=1` for drafts. Subdomain resolution exists in code and
  tests but is not usable until wildcard DNS exists on the host.
- Per-store identity read from `stores`: name, tagline, logo, currency, theme
  tokens, WhatsApp number. No hardcoded merchant number anywhere.
- Catalogue from `store_products`, categories, prices in minor units, honest
  "Contact for price" for null prices, stock states.
- Tier gating: Starter = grid only. Growth adds search, category chips,
  sorting, quick view.
- Product detail at `/s/<slug>/p/<id>`, scoped to that store. Cross-store id 404s.
- Cart with per-store isolation in localStorage (`anaxx:cart:v1:<slug>`),
  quantity edits, totals, unpriced items routed to enquiry instead of totals.
- WhatsApp checkout (single and cart) with names, quantities, line totals,
  encoded, to the store's own number.
- Draft gate: any status other than `live` returns 404 without `?preview=1`,
  fail-closed on blank status. Preview reads use a server-side key that never
  reaches the browser.

## Preview and routes tested
Preview: https://anaxx-storefront-preview.pages.dev
- `/s/velora-hair` 200 · `/s/neria-skin` 200 · `/s/neria-skin-starter` 200 · `/s/velora-hair-growth` 200
- `/s/priscofresh-test-2026-12` 404 (draft) · `?preview=1` 200
- unknown slug 404 · cross-store product id 404

## Tests and QA
- Automated: 107/107 across 8 suites.
- Browser QA: 390x844 and 1366x900, zero console errors on the three storefront
  pages tested (the only console errors seen were on intentional 404 routes).

## Accessibility
40 pairs audited. The earlier 10 failures were resolved with the approved
palette-only changes (accent-text for small accent text, line-strong for
control borders). Two hero pairs still failed at 3.90:1 under accent-text, so
the hero eyebrow and hero stat label now use the existing `ink` token, measured
at 9.01:1. Current result: 0 failing pairs.

## Out-of-stock fixture
`ACM Deep White Body Lotion` (id bc648724-43ee-4266-a569-75d29017eb91) in the
PriscoFresh test store is set to `stock_status = out_of_stock` purely to exercise
the runtime, and its description carries a TEST FIXTURE note. Verified at both
widths: card renders `card is-out`, no add button on the card, no add button on
detail, "unavailable" copy shown, and priced in-stock products still add to cart.

## Store and data safety
- Six stores, unchanged counts: glow-beauty 1, neria-skin 6, neria-skin-starter 6,
  velora-hair 6, velora-hair-growth 6, priscofresh-test-2026-12 26 (draft, TEST).
- PriscoFresh remains the demo and QA fixture; it is labelled TEST and is not
  presented as a commissioned client site.
- No production schema change was made. No orders, customers, payments or
  testimonials were created.
- The four standalone demo storefronts were not modified or redeployed.

## Known limitations (unchanged, not addressed here)
- Paid-tier product caps are not enforced at database level.
- No custom domains; hostname-to-store needs a domains table and DNS.
- No product-image upload flow in onboarding.
- Pickup/delivery text is static because `stores` has no address column.
- No order management; checkout hands the cart to WhatsApp.
- No payment processing.
- Path-based routes only for now.
