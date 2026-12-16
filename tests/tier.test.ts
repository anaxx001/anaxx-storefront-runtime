
import { describe, expect, it } from 'vitest';
import { buildTheme, FEATURE_MAP, featuresForTier, resolveTier, tierFromMap } from '../src/lib/theme';
import { documentShell } from '../src/render/document';
import { buildViewModel } from '../src/lib/view-model';
import type { Product, Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

const flags = (t: 'starter' | 'growth') => featuresForTier(t) as unknown as Record<string, boolean>;
const GROWTH_ONLY = ['filters', 'sort', 'related'];
// quickView moved to Starter in the storefront repair: Quick View is required on
// every product card in both packages.

const resolution: Resolution = {
  slug: 'velora-hair',
  source: 'path',
  preview: false,
  tierOverride: null,
  host: 'anaxx-storefront-preview.pages.dev',
  malformed: false,
  reason: null,
};

describe('Starter vs Growth feature map', () => {
  it('growth unlocks filters, sort, quick view and related', () => {
    const g = flags('growth');
    for (const key of GROWTH_ONLY) expect(g[key], `growth.${key}`).toBe(true);
  });

  it('starter has none of the growth-only controls', () => {
    const s = flags('starter');
    for (const key of GROWTH_ONLY) expect(s[key], `starter.${key}`).toBe(false);
  });

  it('is one map, not duplicated components: both tiers share the same key set', () => {
    expect(Object.keys(FEATURE_MAP.starter).sort()).toEqual(Object.keys(FEATURE_MAP.growth).sort());
  });

  it('defaults to starter for an unknown or missing tier', () => {
    expect(resolveTier({ slug: 'x', dbTier: null }).tier).toBe('starter');
    expect(resolveTier({ slug: 'x', dbTier: 'platinum' }).tier).toBe('starter');
    expect(resolveTier({ slug: 'x', dbTier: null }).source).toBe('default');
  });

  it('reads the tier from the row, and only lets an override win', () => {
    const db = resolveTier({ slug: 'x', dbTier: 'growth' });
    expect(db.tier).toBe('growth');
    expect(db.source).toBe('database');
    const over = resolveTier({ slug: 'x', dbTier: 'starter', override: 'growth' });
    expect(over.tier).toBe('growth');
    expect(over.source).toBe('override');
  });

  it('falls back to the slug map when the row carries no readable tier', () => {
    expect(tierFromMap('neria-skin-growth')).toBe('growth');
    expect(tierFromMap('velora-hair')).toBe('starter');
    const r = resolveTier({ slug: 'neria-skin-growth', dbTier: null });
    expect(r.tier).toBe('growth');
    expect(r.source).toBe('map');
    const selected = resolveTier({ slug: 'new-wig-store', dbTier: null, theme: { preset: 'navy-amber', template: 'wig-master' } });
    expect(selected.tier).toBe('growth');
    expect(selected.source).toBe('map');
    // Its own fixtures: the shared store/products live in a later describe block.
    const wigStore = {
      id: 's-wig', name: 'Wig Store', slug: 'new-wig-store', tagline: 'x', logo_url: null,
      theme: { preset: 'navy-amber', template: 'wig-master' }, tier: 'starter',
      currency: 'NGN', whatsapp_number: '07031234567', status: 'live',
    } as unknown as Store;
    const wigProducts = [
      { id: 'w1', store_id: 's-wig', name: 'Silk Straight Wig', description: null, price: 200000,
        price_was: null, currency: 'NGN', category: 'Wigs', image_url: null, images: [],
        stock_status: 'in_stock', is_visible: true, sort_order: 1 },
    ] as unknown as Product[];
    const starter = buildViewModel(wigStore, wigProducts, { resolution });
    expect(starter.tier).toBe('starter');
    expect(starter.theme.wigMaster).toBe(false);
    expect(starter.theme.displayFont).not.toContain('V-Cormorant');
  });
});

describe('rendered surface per tier', () => {
  const store = {
    id: 's1', name: 'Velora Hair', slug: 'velora-hair', tagline: 'x', logo_url: null,
    theme: null, currency: 'NGN', whatsapp_number: '07031234567', status: 'live',
  } as unknown as Store;

  const products = [
    { id: 'p1', store_id: 's1', name: 'Silk Serum', description: null, price: 12000, price_was: null,
      currency: 'NGN', category: 'Serums', image_url: null, images: [], stock_status: 'in_stock',
      is_visible: true, sort_order: 1 },
    { id: 'p2', store_id: 's1', name: 'Repair Mask', description: null, price: 9000, price_was: 12000,
      currency: 'NGN', category: 'Treatments', image_url: null, images: [], stock_status: 'out_of_stock',
      is_visible: true, sort_order: 2 },
  ] as unknown as Product[];

  it('growth view model exposes the growth features, starter does not', () => {
    const g = buildViewModel(store, products, { resolution, tierOverride: 'growth' });
    const s = buildViewModel(store, products, { resolution, tierOverride: 'starter' });
    const gf = g.features as unknown as Record<string, boolean>;
    const sf = s.features as unknown as Record<string, boolean>;
    for (const key of GROWTH_ONLY) {
      expect(gf[key], `growth.${key}`).toBe(true);
      expect(sf[key], `starter.${key}`).toBe(false);
    }
    expect(g.tier).toBe('growth');
    expect(s.tier).toBe('starter');
    expect(g.tierSource).toBe('override');
  });

  it('both tiers carry the same catalogue, categories and out-of-stock state', () => {
    const g = buildViewModel(store, products, { resolution, tierOverride: 'growth' });
    const s = buildViewModel(store, products, { resolution, tierOverride: 'starter' });
    const names = (vm: typeof g) => vm.products.map((p) => p.name).sort();
    expect(names(g)).toEqual(names(s));
    expect(names(g)).toEqual(['Repair Mask', 'Silk Serum']);
    expect(g.categories.map((c) => c.category).sort()).toEqual(['Serums', 'Treatments']);
    expect(g.counts.products).toBe(2);
    expect(g.counts.outOfStock).toBe(1);
    const out = g.products.find((p) => p.name === 'Repair Mask');
    expect(out?.outOfStock).toBe(true);
    expect(out?.priceWasLabel).not.toBeNull();
    expect(out?.discount).toBeGreaterThan(0);
  });

  /* Regression: the shell used to emit `<html lang="en"--bg:…>` (declarations
     with no style attribute), so the browser discarded every token, both
     stores fell back to system fonts and the merchant palette never applied.
     A fake browser does not catch that, a string assertion does. */
  it('emits the store tokens as a real style attribute on <html>', () => {
    const theme = buildTheme({
      family: 'velora',
      palette: { bg: '#FAF6F0', surface: '#E9DFD3', ink: '#291C1B', accent: '#C5A16B', accentDeep: '#A8854F' },
    });
    const html = documentShell({
      seo: { title: 'T', description: 'D', canonical: 'https://x/s/velora-hair', image: null, robots: 'index' },
      theme,
      body: '<main>x</main>',
    });
    expect(html).toContain('<html lang="en" style="--bg:');
    expect(html).not.toMatch(/<html lang="en"--/);
    const attr = html.match(/<html lang="en" (style="[^"]*")>/);
    expect(attr, 'html carries a complete style attribute').not.toBeNull();
    const style = attr![1];
    for (const token of ['--bg:', '--surface:', '--ink:', '--line:', '--accent:', '--font-display:']) {
      expect(style, token).toContain(token);
    }
    // no unescaped double quote may appear inside the attribute value
    expect(style.slice(7, -1)).not.toContain('"');
    expect(style).toContain('--font-display:\'Anaxx Serif\'');

    // and with no theme the attribute is omitted entirely, not left dangling
    const bare = documentShell({
      seo: { title: 'T', description: 'D', canonical: 'https://x/', image: null, robots: 'noindex' },
      theme: null,
      body: '<main>x</main>',
    });
    expect(bare).toContain('<html lang="en">');
  });

  it('builds the WhatsApp order link from the store row, not a constant', () => {
    const vm = buildViewModel(store, products, { resolution, tierOverride: 'starter' });
    const order = vm.products[0].orderUrl as string;
    expect(order).toContain('wa.me/2347031234567');
    const other = buildViewModel(
      { ...store, whatsapp_number: '08022223333' } as unknown as Store,
      products,
      { resolution, tierOverride: 'starter' },
    );
    expect(other.products[0].orderUrl).toContain('wa.me/2348022223333');
  });
});
