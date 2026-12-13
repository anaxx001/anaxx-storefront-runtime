/**
 * RETIRED.
 *
 * This file used to hold CONSULT_BAND and PICKUP_BAND: a static skin-consult
 * block and a hardcoded Port Harcourt pickup address, rendered on preview pages
 * (and, after a regression, on a live scarves storefront whose cart showed a
 * skincare consultation prompt). They are deleted, not hidden: a shopper must
 * never see another store's vertical, another store's address, or copy nobody
 * typed.
 *
 * Pickup is now the store's own `pickup_note` and nothing else, rendered only
 * when it is non-empty (see bands() in src/render/markup.ts). A consult section
 * has no public data source and is not rendered at all.
 */
export const BANDS_ARE_STATIC = false;
