/**
 * Footer band, closing panel and mosaic label legibility.
 *
 * The demos are the bar: a multi-column footer, a treated closing block with
 * numbered steps and a photo, and category labels that stay readable on a pale
 * product photo. Each test below pins one of those, including the fallbacks a
 * brand-new store with no customisation relies on.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildViewModel } from '../src/lib/view-model';
import { contactBand, footer } from '../src/render/markup';
import type { Product, Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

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
  };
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

function view(over: Partial<Store> = {}, items: Product[] = [product()]) {
  return buildViewModel(store(over), items, { resolution });
}

const css = readFileSync(new URL('../src/styles/app.css', import.meta.url), 'utf8');

describe('footer band', () => {
  it('renders the brand block, navigation columns and the legal row', () => {
    const vm = view({}, [
      product(),
      product({ id: 'p-2', category: 'Serums', image_url: 'https://cdn.example/serum.jpg' }),
    ]);
    const html = footer(vm);
    expect(html).toContain('class="foot__top"');
    expect(html).toContain('class="foot__brand"');
    expect(html).toContain('class="foot__word">Velora<');
    expect(html).toContain('Hair growth, done properly');
    expect(html).toContain('class="foot__cols"');
    expect(html).toContain('class="foot__h">Shop<');
    expect(html).toContain('data-scroll-cat="Oils"');
    expect(html).toContain('data-scroll-cat="Serums"');
    expect(html).toContain('class="foot__h">The store<');
    expect(html).toContain('class="foot__h">Contact<');
    expect(html).toContain('Chat on WhatsApp');
    expect(html).toContain('Order on WhatsApp');
    expect(html).toContain(`© ${new Date().getFullYear()} Velora. All rights reserved.`);
    expect(html).toContain('Prices in NGN');
    expect(html).toContain('Storefront by Anaxx Commerce');
  });

  it('never renders an empty social row', () => {
    expect(footer(view())).not.toContain('foot__social');
    const withIg = footer(view({ instagram_url: 'https://instagram.com/velora' } as Partial<Store>));
    expect(withIg).toContain('class="foot__social"');
    expect(withIg).toContain('aria-label="Instagram"');
  });

  it('falls back to fewer columns on a bare store', () => {
    const bare = view({ whatsapp_number: null, tagline: null }, []);
    const html = footer(bare);
    expect(html).toContain('class="foot__brand"');
    // no catalogue: no Shop column, no category links
    expect(html).not.toContain('class="foot__h">Shop<');
    expect(html).not.toContain('data-scroll-cat');
    // no number: the contact column says so instead of linking a dead button
    expect(html).toContain('WhatsApp number not added yet.');
    expect(html).not.toContain('Chat on WhatsApp');
    // the legal row is never optional
    expect(html).toContain('All rights reserved.');
  });

  it('drops the Shop column when a store has a single category', () => {
    const html = footer(view({}, [product(), product({ id: 'p-3' })]));
    expect(html).toContain('class="foot__h">Shop<');
    expect(html).toContain('All 2 pieces');
    // one category is already covered by "All pieces": no list of one
    expect(html).not.toContain('data-scroll-cat');
  });

  it('carries the store logo into the footer mark when it has one', () => {
    const html = footer(view({ logo_url: 'https://cdn.example/logo.png' } as Partial<Store>));
    expect(html).toContain('brand__logo');
    expect(html).toContain('https://cdn.example/logo.png');
  });
});

describe('closing panel', () => {
  it('renders numbered steps, the store photo and the WhatsApp CTA', () => {
    const html = contactBand(view());
    expect(html).toContain('class="closing__panel');
    expect(html).toContain('class="steps"');
    expect(html.match(/class="steps__n"/g)).toHaveLength(3);
    expect(html).toContain('Build the bag');
    expect(html).toContain('Send one message');
    expect(html).toContain('Confirm with the store');
    expect(html).toContain('class="closing__media"');
    expect(html).toContain('https://cdn.example/oil.jpg');
    expect(html).toContain('class="btn btn--wa btn--lg closing__cta"');
    expect(html).toContain('Message Velora');
    expect(html).toContain('id="contact"');
  });

  it('goes single column, never an empty frame, when the store has no photo', () => {
    const html = contactBand(view({}, [product({ image_url: null } as Partial<Product>)]));
    expect(html).toContain('closing__panel--flat');
    expect(html).not.toContain('closing__media');
    expect(html).toContain('class="steps"');
  });

  it('shows no ordering steps and no CTA when there is no WhatsApp number', () => {
    const html = contactBand(view({ whatsapp_number: null }));
    expect(html).toContain('This store has no WhatsApp number yet');
    expect(html).not.toContain('class="steps"');
    expect(html).not.toContain('Message Velora');
    expect(html).toContain('Browse the collection');
  });

  it('uses the hero photo ahead of a catalogue photo', () => {
    const vm = view();
    const withHero = { ...vm, hero: { ...vm.hero, image: 'https://cdn.example/hero.jpg' } };
    const html = contactBand(withHero as typeof vm);
    expect(html).toContain('https://cdn.example/hero.jpg');
    expect(html).not.toContain('https://cdn.example/oil.jpg');
  });

  it('is styled by the stylesheet that ships with it', () => {
    expect(css).toContain('.closing__panel {');
    expect(css).toContain('.steps__n {');
    expect(css).toContain('.closing__media img {');
    expect(css).toContain('.foot__cols {');
    expect(css).toContain('.foot__bottom {');
  });
});

describe('mosaic label legibility', () => {
  it('keeps the scrim dark where the label sits, not only at the very bottom', () => {
    const veil = css.slice(css.indexOf('.mos__veil {'), css.indexOf('.mos__body {'));
    // a flat wash over the whole tile, so a white photo is never bare under text
    expect(veil).toContain('rgba(14, 10, 8, 0.18)');
    // and the gradient still holds >= 0.7 alpha inside the text band
    expect(veil).toMatch(/rgba\(14, 10, 8, 0\.72\) 22%/);
    expect(veil).toContain('rgba(14, 10, 8, 0.88) 0%');
  });

  it('adds a shadow so glyph edges survive a busy photo', () => {
    expect(css).toMatch(/\.mos__label,\s*\.mos__meta,\s*\.mos__go \{\s*text-shadow:/);
  });
});

describe('desktop rhythm', () => {
  it('drives every band from one section value at 1366', () => {
    const block = css.slice(css.indexOf('/* ── desktop rhythm'));
    expect(block).toContain('@media (min-width: 1000px)');
    expect(block).toMatch(/\.closing \{\s*padding-block: var\(--section-y\);/);
    expect(block).toMatch(/\.story \{\s*padding-block: var\(--section-y\);/);
    expect(block).toContain('.section--cats');
  });
});
