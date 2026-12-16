/**
 * Interim tier map.
 *
 * WHY THIS FILE EXISTS
 * `public.stores.tier` is not in the anon column grant list, so
 *   GET /rest/v1/stores?select=tier
 * returns 42501 permission denied. Verified 2026-12-11 against the live
 * project. The runtime therefore reads `tier` from the database when the grant
 * allows it (it tries `select=...,tier` first and self-heals the moment the
 * grant lands) and otherwise falls back to this public map.
 *
 * It is public data, not a secret, and it is the ONE thing in Phase 1 that is
 * not database-driven. Proposed Phase 2 fix (not applied):
 *   GRANT SELECT (tier) ON public.stores TO anon;
 * which is a privilege grant, not a schema change.
 */
export const TIER_MAP: Readonly<Record<string, 'starter' | 'growth'>> = {
  'velora-hair': 'starter',
  'velora-hair-starter': 'starter',
  'velora-hair-growth': 'growth',
  'neria-skin': 'growth',
  'neria-skin-starter': 'starter',
  'neria-skin-growth': 'growth',
  'glow-beauty': 'starter',
  // Protected master QA stores also need an explicit public fallback: the
  // Preview environment intentionally has no service-role credential, so
  // anon reads cannot see stores.tier for these live rows.
  'qa-wig-starter': 'starter',
  'qa-wig-growth': 'growth',
  'qa-skin-starter': 'starter',
  'qa-skin-growth': 'growth',
};

export const DEFAULT_TIER: 'starter' | 'growth' = 'starter';
