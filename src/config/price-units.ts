/**
 * Price units: what the number in `store_products.price` actually MEANS.
 *
 * Both conventions are live in production and neither can be inferred safely
 * from the number alone, so the unit is decided per STORE, never per value:
 *
 *   'major'  the number is already the amount in naira  (285000 -> ₦285,000)
 *   'minor'  the number is kobo/cents                   (285000 -> ₦2,850)
 *
 * Resolution order:
 *   1. stores.price_unit, when the row carries it (server-side read only).
 *   2. DECLARED, the per-store table below, keyed by slug prefix.
 *   3. DEFAULT_UNIT.
 *
 * DEFAULT_UNIT is 'major' because that is what the Anaxx admin writes: the
 * owner types a naira amount in the price field and that number is stored as
 * typed (a product priced 50,000 is stored as 50000). Resolving an unknown
 * store as kobo divided those rows by 100 and shipped the wrong amount to the
 * page and to the WhatsApp order text. Real kobo stores are named explicitly
 * in DECLARED (or carry stores.price_unit), so a kobo row still renders kobo.
 * Every unresolved store is reported through the x-anaxx-price-unit-source
 * response header, so the remaining default is visible instead of silent.
 *
 * Nothing here writes to the database.
 */

export type PriceUnit = 'major' | 'minor';

const ALIASES: Record<string, PriceUnit> = {
  major: 'major',
  naira: 'major',
  ngn: 'major',
  units: 'major',
  unit: 'major',
  whole: 'major',
  minor: 'minor',
  kobo: 'minor',
  cents: 'minor',
  subunit: 'minor',
  sub: 'minor',
};

/**
 * Confirmed against the live rows on 2026-12-11 (Supabase rartqeehwlaonu
 * wibrzf): velora-hair holds 285000 for Adaeze (the standalone Growth build
 * shows ₦285,000), neria-skin holds 28500 (₦28,500). Both are whole naira.
 * priscofresh rows are kobo. Keyed by prefix so 'velora-hair'-anything and any
 * future '-starter'/'-growth' variant of the same client inherit it.
 */
const DECLARED: Array<{ prefix: string; unit: PriceUnit }> = [
  { prefix: 'velora', unit: 'major' },
  { prefix: 'neria', unit: 'major' },
  { prefix: 'glow-beauty', unit: 'major' },
  { prefix: 'prisco', unit: 'minor' },
];

const DEFAULT_UNIT: PriceUnit = 'major';

function normalise(value: string | null | undefined): PriceUnit | null {
  if (!value) return null;
  return ALIASES[String(value).trim().toLowerCase()] ?? null;
}

export interface PriceUnitInput {
  slug: string;
  /** stores.price_unit, if the read was privileged enough to include it. */
  dbUnit?: string | null;
  /** The store's own price values, available for future heuristics. */
  prices?: Array<number | null | undefined>;
}

export interface PriceUnitResolution {
  unit: PriceUnit;
  source: 'database' | 'declared' | 'default';
}

export function resolvePriceUnit(input: PriceUnitInput): PriceUnitResolution {
  const fromDb = normalise(input.dbUnit);
  if (fromDb) return { unit: fromDb, source: 'database' };

  const slug = (input.slug || '').trim().toLowerCase();
  // Prefix match, so 'priscofresh-test-2026-12' (the real legacy slug shape),
  // 'velora-hair-growth' and any future '-starter'/'-growth' variant of the
  // same client inherit the declared unit. The dash form is kept alongside so
  // both readings of "prefix" resolve the same way.
  const hit = DECLARED.find(
    (row) => slug === row.prefix || slug.startsWith(row.prefix) || slug.startsWith(`${row.prefix}-`),
  );
  if (hit) return { unit: hit.unit, source: 'declared' };

  return { unit: DEFAULT_UNIT, source: 'default' };
}

/** Every declared store, for the report and for tests. */
export function declaredUnits(): ReadonlyArray<{ prefix: string; unit: PriceUnit }> {
  return DECLARED;
}

export const FALLBACK_UNIT: PriceUnit = DEFAULT_UNIT;
