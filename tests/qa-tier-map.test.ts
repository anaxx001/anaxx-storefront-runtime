import { describe, expect, it } from 'vitest';
import { resolveTier, tierFromMap } from '../src/lib/theme';

describe('protected QA store tier fallbacks', () => {
  it.each([
    ['qa-wig-starter', 'starter'],
    ['qa-wig-growth', 'growth'],
    ['qa-skin-starter', 'starter'],
    ['qa-skin-growth', 'growth'],
  ] as const)('%s resolves to %s when the database tier is not readable', (slug, expected) => {
    expect(tierFromMap(slug)).toBe(expected);
    expect(resolveTier({ slug, dbTier: null })).toEqual({ tier: expected, source: 'map' });
  });
});
