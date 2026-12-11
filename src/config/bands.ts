/**
 * STATIC FALLBACK BANDS.
 *
 * These are NOT store data, and they are deliberately marked as such.
 * `public.stores` has no address / pickup / delivery / consult column (checked
 * against information_schema on 2026-12-11: cloudflare_project, created_at,
 * currency, customer_name, id, live_url, logo_url, name, notes, owner_email,
 * repo_url, slug, status, tagline, theme, tier, updated_at, whatsapp_number).
 * Until a column exists, the copy lives here as a constant. The day one lands,
 * these become a column read and this file goes away.
 *
 * They render in PREVIEW only, so no live store's page changes while the copy
 * is still provisional.
 */
export const CONSULT_BAND = {
  eyebrow: 'Skin consultation',
  title: 'Ask about your skin concern',
  lede: 'Not sure which piece suits your skin? Send a message with your concern and the store replies with what fits.',
  cta: 'Ask about your skin',
  message: "Hello {store}, I'd like help with a skin concern: ",
} as const;

export const PICKUP_BAND = {
  eyebrow: 'Pickup & delivery',
  title: 'Pickup at Rukpokwu-Eneka Road, Port Harcourt',
  lede: 'Collect in person at Rukpokwu-Eneka Road, Port Harcourt. Delivery is available; the fee and the coverage area are confirmed with you before you pay.',
  note: 'Delivery fee and coverage are confirmed per order. No fixed delivery price is shown.',
} as const;

/** True while the bands above are constants rather than a stores column. */
export const BANDS_ARE_STATIC = true;
