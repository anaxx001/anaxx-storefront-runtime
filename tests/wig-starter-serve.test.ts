import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Store } from '../src/lib/types';
import {
  applyStarterBasename,
  applyStarterProductFlags,
  applyStarterCurrency,
  cartStorageKey,
  currencyPresentation,
  generateStoreConfig,
  injectStarterLayers,
  STARTER_PRODUCT_CAP,
  starterMountFor,
  starterPublicPathFor,
  wishlistStorageKey,
} from '../src/wig/starter';
import { applyStarterCopy, copyProbeCounts, starterCopyFor } from '../src/wig/starter-copy';

const ROOT = join(__dirname, '..');
const BUNDLE = join(ROOT, 'public', 'wig-starter', 'assets', 'index-eeFaJRRL.js');
const TEMPLATE_CSS = join(ROOT, 'public', 'wig-starter', 'assets', 'index-LgULgtdx.css');
const LAYER_DIR = join(ROOT, 'public', 'wig-starter-layer');

const store = {
  id: '00000000-0000-4000-8000-000000000000',
  slug: 'starter-qa-test',
  name: 'Starter QA Test',
  tagline: null,
  whatsapp_number: '+2348012345678',
  currency: 'NGN',
  status: 'draft',
  theme: {},
} as unknown as Store;

describe('the starter store config', () => {
  it('keeps the preview flag out of the path the template appends to', () => {
    const plain = generateStoreConfig(store, '/tpl-starter/starter-qa-test', false, 'https://x.dev');
    const preview = generateStoreConfig(store, '/tpl-starter/starter-qa-test', true, 'https://x.dev');
    // The template does `${supabaseUrl}/rest/v1/stores`: a `?preview=1` there
    // would land mid-path and 404.
    expect(plain).toContain('"https://x.dev/tpl-starter/starter-qa-test/__db"');
    expect(preview).toContain('"https://x.dev/tpl-starter/starter-qa-test/__db/preview"');
    expect(preview).not.toContain('__db?preview');
  });

  it('publishes the per-store keys and the router base to the client', () => {
    const config = generateStoreConfig(store, '/tpl-starter/starter-qa-test', false, '');
    expect(config).toContain(`base: "${starterPublicPathFor(store.slug)}"`);
    expect(config).toContain(`cartKey: "${cartStorageKey(store.slug, store.id)}"`);
    expect(config).toContain(`wishlistKey: "${wishlistStorageKey(store.slug, store.id)}"`);
    expect(starterPublicPathFor(store.slug)).toBe('/s/starter-qa-test');
    expect(starterMountFor(store.slug)).toBe('/tpl-starter/starter-qa-test');
  });

  it('uses Kenyan shillings and the Kenyan locale for KES stores', () => {
    expect(currencyPresentation('KES')).toEqual({ symbol: 'KSh ', locale: 'en-KE' });
    const kenyan = { ...store, currency: 'KES' } as Store;
    const config = generateStoreConfig(kenyan, '/tpl-starter/zawadi-crown', true, 'https://preview.example');
    expect(config).toContain('currency: "KES"');
    expect(config).toContain('currencySymbol: "KSh "');
    expect(config).toContain('locale: "en-KE"');
    expect(config).not.toContain('₦');
  });

  it('keeps the naira presentation for NGN stores', () => {
    expect(currencyPresentation('NGN')).toEqual({ symbol: '₦', locale: 'en-NG' });
  });

  it('never gives two stores the same bag or wishlist key', () => {
    expect(cartStorageKey('a')).not.toBe(cartStorageKey('b'));
    expect(wishlistStorageKey('a')).not.toBe(wishlistStorageKey('b'));
    expect(cartStorageKey('a')).not.toBe(wishlistStorageKey('a'));
  });

  it('keeps the 20 product cap', () => {
    expect(STARTER_PRODUCT_CAP).toBe(20);
  });
});

describe('the served starter bundle', () => {
  const bundle = readFileSync(BUNDLE, 'utf8');

  it('uses explicit product flags for Bestsellers and New Arrivals', () => {
    const rendered = applyStarterProductFlags(bundle);
    expect(rendered).toContain('featured:!!e.is_featured,isNew:!!e.is_new');
    expect(rendered).not.toContain('featured:t<8,isNew:t<3');
  });

  it('carries no store-specific word when a store has said nothing', () => {
    const rendered = applyStarterCopy(bundle, starterCopyFor(store), cartStorageKey(store.slug, store.id));
    expect(/elora/i.test(rendered)).toBe(false);
    expect(rendered).not.toContain('velora.cart.v1');
  });

  it('anchors every literal it claims to own exactly once', () => {
    const problems = copyProbeCounts(bundle).filter((probe) => probe.count !== 1);
    expect(problems).toEqual([]);
  });

  it('replaces the two array-rendered headings from the store own copy', () => {
    const renamed = {
      ...store,
      theme: {
        starterCopy: {
          'home.bestsellers.heading': 'Most wanted',
          'home.new.heading': 'Just landed',
        },
      },
    } as unknown as Store;
    const rendered = applyStarterCopy(bundle, starterCopyFor(renamed), cartStorageKey(store.slug, store.id));
    expect(rendered).toContain('children:"Most wanted"');
    expect(rendered).toContain('children:"Just landed"');
    expect(rendered).not.toContain('children:"Bestsellers"');
    expect(rendered).not.toContain('children:"New arrivals"');
  });

  it('falls back to a neutral heading, never to no heading', () => {
    const rendered = applyStarterCopy(bundle, starterCopyFor(store), cartStorageKey(store.slug, store.id));
    const values = starterCopyFor(store);
    expect(rendered).toContain(`children:"${values['home.bestsellers.heading']}"`);
    expect(rendered).toContain(`children:"${values['home.new.heading']}"`);
  });

  it('uses the store own basename and the store own bag key', () => {
    const rendered = applyStarterBasename(
      applyStarterCopy(bundle, starterCopyFor(store), cartStorageKey(store.slug, store.id)),
      starterPublicPathFor(store.slug)
    );
    expect(rendered).toContain('"/s/starter-qa-test"');
    expect(rendered).not.toContain('basename:t="/"');
    expect(rendered).toContain(JSON.stringify(cartStorageKey(store.slug, store.id)));
    expect(rendered).not.toContain('velora.cart.v1');
  });

  it('formats every price with the store own currency, never a baked-in naira', () => {
    /* The template's money() was `\u20a6${Intl.NumberFormat("en-NG")}` with the
       symbol hardcoded, so a KES store still printed naira everywhere the
       bundle painted a price. It now reads the resolved config, which carries
       currencySymbol / locale for every store. */
    expect(bundle).toContain('`\u20a6${new Intl.NumberFormat("en-NG"');
    const rendered = applyStarterCurrency(
      applyStarterBasename(
        applyStarterCopy(bundle, starterCopyFor(store), cartStorageKey(store.slug, store.id)),
        starterPublicPathFor(store.slug)
      )
    );
    expect(rendered).not.toContain('`\u20a6${new Intl.NumberFormat(');
    expect(rendered).toContain('${fe.currencySymbol||"\u20a6"}');
    expect(rendered).toContain('fe.locale||"en-NG"');
    // exactly one formatter exists, so exactly one symbol source remains
    expect(rendered.match(/new Intl\.NumberFormat\(fe\.locale/g)).toHaveLength(1);
  });

  it('leaves a bundle that already reads the config alone', () => {
    const once = applyStarterCurrency(bundle);
    expect(applyStarterCurrency(once)).toBe(once);
  });

  it('leaves the copied bundle on disk untouched', () => {
    expect(bundle).toContain('velora.cart.v1');
    expect(/elora/i.test(bundle)).toBe(true);
  });
});

describe('the starter layer', () => {
  const css = readFileSync(join(LAYER_DIR, 'starter.css'), 'utf8');
  const js = readFileSync(join(LAYER_DIR, 'wishlist.js'), 'utf8');
  const templateCss = readFileSync(TEMPLATE_CSS, 'utf8');

  it('hides the header cart exactly where the template dock is visible', () => {
    // the template shows its dock under 900px and hides it from 900px up
    expect(templateCss).toContain('@media (min-width: 900px){.mobile-dock{display:none}}');
    expect(css).toContain('@media (max-width: 899px)');
    expect(css).toContain('.site-header .cart-btn');
    // and only there: no rule hides the dock's own bag
    expect(css).not.toMatch(/\.wl-dock-bag\s*\{[^}]*display:\s*none/);
  });

  it('is injected after the template own stylesheets, before </head>', () => {
    const html = '<html><head><link rel="stylesheet" href="/x/a.css" /></head><body></body></html>';
    const out = injectStarterLayers(html, '/tpl-starter/starter-qa-test', store);
    expect(out.indexOf('__layer/starter.css')).toBeGreaterThan(out.indexOf('/x/a.css'));
    expect(out.indexOf('__layer/pin.css')).toBeGreaterThan(out.indexOf('__layer/starter.css'));
    expect(out.indexOf('__layer/wishlist.js')).toBeLessThan(out.indexOf('</head>'));
    expect(out).toContain('<script defer');
  });

  it('carries the owner pin fix, so the starter header cannot fade on scroll', () => {
    const pin = readFileSync(join(process.cwd(), 'public/wig-layer/pin.css'), 'utf8');
    expect(pin).toContain('.site-header.is-hidden');
    const html = '<html><head></head><body></body></html>';
    const out = injectStarterLayers(html, '/tpl-starter/starter-qa-test', store);
    expect(out).toContain('/tpl-starter/starter-qa-test/__layer/pin.css');
  });

  it('stores the wishlist client side only, under this store own key', () => {
    expect(/elora/i.test(js)).toBe(false);
    expect(js).toContain('cfg.wishlistKey');
    expect(js).toContain('cfg.cartKey');
    expect(js).toContain('localStorage');
    // no server write anywhere in the layer
    expect(js).not.toMatch(/method:\s*['"]POST['"]/);
    expect(js).not.toContain('supabaseKey');
  });

  it('gives the dock exactly four entries: home, shop, wishlist, bag', () => {
    expect(js).toContain('nav.mobile-dock');
    expect(js).toContain('Wishlist');
    // the two layer entries are appended after Home and Shop, in that order
    expect(js).toContain('dock.appendChild(wishlist)');
    expect(js).toContain('dock.appendChild(bag)');
    expect(js).not.toContain('dock.insertBefore');
    expect(js).toContain("BASE + '/cart'");
  });

  it('anchors both injected dock tabs, so a badge lands on its own tab', () => {
    // the reported defect: only .wl-dock was positioned, so the bag count
    // resolved against the fixed dock and painted over the Collections tab
    expect(css).toMatch(/\.mobile-dock a\.wl-dock,\s*\n\.mobile-dock a\.wl-dock-bag\s*\{\s*position:\s*relative;/);
    expect(js).toContain("'.wl-dock-bag .wl-count'");
  });
  it('carries the bag line shape the template hydrates from storage', () => {
    for (const field of ['productId', 'unitPrice', 'quantity', 'selections', 'maxQuantity', 'key']) {
      expect(js).toContain(field);
    }
  });
});
