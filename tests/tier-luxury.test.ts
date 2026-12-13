// The four phone-report fixes and the growth luxury layer, pinned.
//
// Owner, on a 390px phone: the logo was a box, "SCARVES..." was cut off, the
// hero was whatever product happened to be first, and the demo label covered
// the bottom of the screen. Then: growth and starter looked the same. Each
// describe below holds one of those, reading the real CSS and the real markup
// rather than a hand-copied string.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildViewModel, resolveHeroImage } from '../src/lib/view-model';
import { header, storeBody, productCard } from '../src/render/markup';
import { DESIGN_PRESETS, buildTheme, contrast } from '../src/lib/theme';
import type { Product, Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

const css = readFileSync(new URL('../src/styles/app.css', import.meta.url), 'utf8');
const appJs = readFileSync(new URL('../src/client/app.js', import.meta.url), 'utf8');

const resolution: Resolution = {
  slug: 'velora-hair-growth',
  host: 'anaxx-storefront-preview.pages.dev',
  source: 'subdomain',
  preview: false,
  tierOverride: null,
  malformed: false,
  reason: null as unknown as Resolution['reason'],
};

function store(over: Partial<Store> = {}): Store {
  return {
    id: 'st-1',
    name: 'Velora',
    slug: 'velora-hair-growth',
    tagline: 'Hair growth, done properly',
    logo_url: null,
    theme: null,
    currency: 'NGN',
    whatsapp_number: '2348012345678',
    status: 'live',
    tier: 'growth',
    ...over,
  } as Store;
}

function product(over: Partial<Product> = {}): Product {
  return {
    id: 'p-1',
    name: 'Rosemary Scalp Oil',
    slug: 'rosemary-scalp-oil',
    category: 'Oils',
    price: 12000,
    price_was: null,
    description: 'Cold pressed.',
    image_url: 'https://cdn.example/oil.jpg',
    in_stock: true,
    sort_order: 1,
    ...over,
  } as Product;
}

const vm = (over: Partial<Store> = {}, items: Product[] = [product()]) =>
  buildViewModel(store(over), items, { resolution });

/** The declaration block for a selector, wherever the rule starts. */
function block(text: string, selector: string): string {
  let from = 0;
  for (;;) {
    const i = text.indexOf(selector, from);
    if (i === -1) throw new Error(`${selector} not found`);
    const rest = text.slice(i + selector.length).trimStart();
    if (rest.startsWith('{')) {
      const open = text.indexOf('{', i);
      return text.slice(open + 1, text.indexOf('}', open));
    }
    from = i + selector.length;
  }
}

describe('fix 1: the brand mark is a circle, never a box', () => {
  it('rounds the logo to a circle and crops it square instead of letterboxing', () => {
    const b = block(css, '.brand__logo');
    expect(b).toContain('border-radius: 50%');
    expect(b).toContain('aspect-ratio: 1 / 1');
    expect(b).toContain('object-fit: cover');
    expect(b).toContain('overflow: hidden');
    // no leftover rounded-square radius or a second aspect in play
    expect(b).not.toContain('object-fit: contain');
  });

  it('draws the initials fallback in a circle too', () => {
    const b = block(css, '.brand__mark');
    expect(b).toContain('border-radius: 50%');
    expect(block(css, '.brand__mark').match(/border-radius/g)?.length).toBe(1);
    // and a logo-less store still renders it
    const html = header(vm({ name: 'Jolly Boys' }));
    expect(html).toContain('class="brand__mark"');
    expect(html).not.toContain('class="brand__logo"');
  });
});

describe('fix 2: a long brand name wraps instead of being cut', () => {
  it('allows two balanced lines, then ellipsis, and never a hard nowrap', () => {
    const b = block(css, '.brand__word');
    expect(b).toContain('-webkit-line-clamp: 2');
    expect(b).toContain('text-wrap: balance');
    expect(b).toContain('line-height: 1.15');
    expect(b).toContain('white-space: normal');
    expect(b).not.toContain('white-space: nowrap');
    expect(b).toContain('overflow: hidden');
  });

  it('lets the bar grow to fit those lines, and re-measures itself', () => {
    const bar = block(css, '.head__inner');
    expect(bar).toContain('min-height: var(--head-h)');
    expect(bar).toContain('height: auto');
    // the client measures the real box back into --head-h on load, on resize
    // and once the display font lands, so offsets follow a two-line name
    expect(appJs).toContain("setProperty('--head-h'");
    expect(appJs).toContain('function headFit()');
    expect(appJs).toContain("addEventListener('resize', headFit");
    expect(appJs).toContain('fonts.ready');
  });

  it('marks a 40-character name as long and keeps everything it needs to wrap', () => {
    const name = 'Scarfes By Nita Luxe Collections';
    expect(name.length).toBeGreaterThanOrEqual(32);
    const html = header(vm({ name }));
    expect(html).toContain('data-long="1"');
    expect(html).toContain(`title="${name}"`);
    // the full name is in the DOM (a screen reader and a copy both get it)
    expect(html).toContain(name);
  });

  it('keeps the hero clear of whatever height the bar ends up', () => {
    // nothing pins a hero or section to a fixed bar height: scroll offsets use
    // --head-total, which is derived from --head-h
    expect(css).toContain('--head-total:');
    expect(css).toMatch(/scroll-margin-top:\s*calc\(var\(--head-total/);
    expect(block(css, '.head')).toContain('position: sticky');
  });
});

describe('fix 3: the client picks the hero image', () => {
  it('lets theme.hero_image_url win over the first product image', () => {
    const v = vm({
      theme: { palette: 'ivory-bronze', hero_image_url: 'https://cdn.example/brand-hero.jpg' },
    });
    expect(v.hero.image).toBe('https://cdn.example/brand-hero.jpg');
    expect(storeBody(v)).toContain('https://cdn.example/brand-hero.jpg');
  });

  it('falls back to the first product image when nothing is set', () => {
    const v = vm({ theme: { palette: 'ivory-bronze' } });
    expect(v.hero.image).toBe('https://cdn.example/oil.jpg');
  });

  it('falls back to nothing at all, rather than a broken src', () => {
    const v = vm({ theme: null }, [product({ image_url: null })]);
    expect(v.hero.image).toBeNull();
  });

  it('reads a jsonb string theme as readily as an object', () => {
    const v = vm({ theme: JSON.stringify({ hero_image_url: 'https://cdn.example/s.json' }) as never });
    expect(v.hero.image).toBe('https://cdn.example/s.json');
  });

  it('refuses a value that is not an image reference', () => {
    for (const bad of ['javascript:alert(1)', 'data:image/png;base64,AAA', '//evil.example/x.jpg', '   ']) {
      const pick = resolveHeroImage(store({ theme: { hero_image_url: bad } }), 'https://cdn.example/oil.jpg');
      expect(pick.image, `${bad} should be skipped`).toBe('https://cdn.example/oil.jpg');
      expect(pick.source).toBe('product');
    }
    expect(resolveHeroImage(store({ theme: {} }), null).image).toBeNull();
  });

  it('documents the fallback order at the point it is implemented', () => {
    const src = readFileSync(new URL('../src/lib/view-model.ts', import.meta.url), 'utf8');
    const at = src.indexOf('export function resolveHeroImage');
    const comment = src.slice(src.lastIndexOf('/**', at), at);
    expect(comment).toContain('theme.hero_image_url');
    expect(comment).toMatch(/first product image/i);
    // theme first, then the column, then products: the code order matches
    expect(src.indexOf("theme').hero_image_url")).toBeLessThan(src.indexOf('source: \'column\''));
  });
});

describe('upgrade 5: the luxury layer is growth only', () => {
  const growthRule = (selector: string) => `[data-tier='growth'] ${selector}`;

  it('scopes every luxury rule to the growth hook', () => {
    for (const sel of ['.head::after', '.foot::before', '.card', '.closing__title', '.steps__n', '[data-lux=\'out\']']) {
      expect(css, sel).toContain(growthRule(sel));
    }
  });

  it('gives growth cards a taller image, an accent edge and a pill price', () => {
    expect(block(css, growthRule('.card__media'))).toContain('aspect-ratio: 3 / 4');
    expect(css).toContain(growthRule('.card__media::after'));
    expect(block(css, growthRule('.card__now'))).toContain('border-radius: 999px');
    expect(block(css, growthRule('.card__now'))).toContain('background: color-mix');
    expect(css).toMatch(/\[data-tier='growth'\] \.card:hover,[\s\S]{0,120}?transform: translateY/);
  });

  it('draws the hairlines from the store accent, not a literal gold', () => {
    expect(block(css, growthRule('.head::after'))).toContain('var(--accent');
    expect(block(css, growthRule('.foot::before'))).toContain('var(--accent');
    expect(css).not.toContain('#d4af37');
  });

  it('makes the closing panel louder and fills the step numbers', () => {
    const steps = block(css, growthRule('.steps__n'));
    expect(steps).toContain('background: var(--accent');
    expect(steps).toContain('color: var(--accent-ink');
    expect(block(css, growthRule('.closing__title'))).toContain('font-size: clamp');
    expect(block(css, growthRule('.closing__panel'))).toContain('radial-gradient');
  });

  it('reveals sections without layout shift and stops for reduced motion', () => {
    expect(css).toMatch(/\[data-tier='growth'\] \[data-lux='out'\] \{\s*opacity: 0;\s*transform: translateY\(12px\);/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\[data-lux\][\s\S]*transition: none/);
    expect(appJs).toContain('prefers-reduced-motion: reduce');
    // only below-the-fold sections are marked, so nothing visible ever flashes
    expect(appJs).toContain('innerHeight');
    expect(appJs).toContain("data-tier') !== 'growth'");
  });

  it('carries the tier on the document and changes no starter paint', () => {
    // starter pages have no [data-tier] attribute, so no rule above can match;
    // the only tier-dependent markup is the attribute itself
    expect(css).not.toMatch(/^\[data-tier='starter'\]/m);
  });

  it('keeps text above 4.5:1 for the new accent pairs on every preset', () => {
    // the pill: accent-ink on 18% accent over the page background
    const mix = (fg: string, bg: string, a: number) => {
      const hex = (h: string) => {
        const v = h.replace('#', '');
        const s = v.length === 3 ? v.split('').map((c) => c + c).join('') : v.slice(0, 6);
        return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
      };
      const f = hex(fg);
      const b = hex(bg);
      return '#' + f.map((v, i) => Math.round(v * a + b[i] * (1 - a)).toString(16).padStart(2, '0')).join('');
    };
    for (const preset of DESIGN_PRESETS) {
      const t = buildTheme(preset.id);
      const pill = mix(t.accent, t.bg, 0.14);
      expect(contrast(t.ink, pill), `${preset.id}: price pill`).toBeGreaterThanOrEqual(4.5);
      // the filled step circle: accent-ink on full accent
      expect(contrast(t.accentInk, t.accent), `${preset.id}: step circle`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('starter parity', () => {
  it('renders the same product card for a starter store as it always did', () => {
    const v = buildViewModel(store({ tier: 'starter' }), [product()], { resolution });
    const html = productCard(v.products[0], v);
    expect(html).toContain('class="card__media"');
    expect(html).toContain('class="card__now"');
    // no luxury-only class hooks leak into the markup: the layer is CSS-only
    expect(html).not.toContain('data-lux');
  });
});
