/**
 * The public surface: what a shopper may actually see.
 *
 * These pin the four things that went wrong in the shared runtime and must not
 * come back:
 *   - editorial/internal copy rendered to customers ("THE STORE", ordering
 *     instructions, a skin-consultation block on a scarf store);
 *   - a demo badge on a live store;
 *   - a cart page with two headings and marketing around it;
 *   - a quick view button that opens nothing.
 * Plus the routes each tier owes (starter's supporting routes, growth's pages)
 * and the WhatsApp handoff, whose text must stay exactly right.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import worker from '../src/server/worker';
import { buildViewModel, isDemoStore } from '../src/lib/view-model';
import { storeBody } from '../src/render/markup';
import { buildCartMessage, buildCartUrl } from '../src/lib/cart';
import type { CartLine } from '../src/lib/cart';
import type { Product, Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

const SERVICE = 'sb_secret_service_only_0000';
const APP = readFileSync(new URL('../src/client/app.js', import.meta.url), 'utf8');

const store = (slug: string, extra: Partial<Store> = {}): Store =>
  ({
    id: 'store-fixed',
    name: 'Velora Hair',
    slug,
    tagline: 'Wigs',
    logo_url: null,
    theme: null,
    currency: 'NGN',
    whatsapp_number: '2349049787588',
    status: 'live',
    tier: null,
    ...extra,
  }) as Store;

const products = (): Product[] =>
  [
    {
      store_id: 'store-fixed',
      id: 'p1',
      name: 'Adaeze Bone Straight Lace Front',
      description: 'A wig.',
      price: 285000,
      price_was: null,
      currency: 'NGN',
      category: 'Wigs',
      image_url: null,
      images: [],
      stock_status: 'in_stock',
      is_visible: true,
      sort_order: 1,
    },
    {
      store_id: 'store-fixed',
      id: 'p2',
      name: 'Closure Frontal Bundle',
      description: 'A bundle.',
      price: 114000,
      price_was: null,
      currency: 'NGN',
      category: 'Bundles',
      image_url: null,
      images: [],
      stock_status: 'in_stock',
      is_visible: true,
      sort_order: 2,
    },
    {
      store_id: 'store-fixed',
      id: 'p3',
      name: 'Hidden Piece',
      description: 'Not for sale yet.',
      price: 50000,
      price_was: null,
      currency: 'NGN',
      category: 'Wigs',
      image_url: null,
      images: [],
      stock_status: 'in_stock',
      is_visible: false,
      sort_order: 3,
    },
  ] as unknown as Product[];

function stub(dbTier: string | null, overrides: Partial<Store> = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const key = ((init?.headers ?? {}) as Record<string, string>).apikey ?? '';
      const json = (body: unknown) =>
        new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
      if (url.includes('select=tier')) return json(key === SERVICE && dbTier ? [{ tier: dbTier }] : []);
      if (url.includes('/rest/v1/stores'))
        return json([store(url.match(/slug=eq\.([^&]+)/)?.[1] ?? 'x', overrides)]);
      if (url.includes('/rest/v1/store_products')) return json(products());
      return json([]);
    })
  );
}

const env = { ASSETS: { fetch: async () => new Response('a') }, SUPABASE_SERVICE_KEY: SERVICE };
const get = (p: string) => worker.fetch(new Request(`https://anaxx-storefront-preview.pages.dev${p}`), env as never);

beforeEach(() => stub('growth'));
afterEach(() => vi.unstubAllGlobals());

/** Render a store's page through the real view model, no HTTP in the way. */
function render(slug: string, page: Resolution['page'] = null, extra: Partial<Store> = {}) {
  const s = store(slug, extra);
  const resolution: Resolution = {
    slug,
    host: 'anaxx-storefront-preview.pages.dev',
    source: 'subdomain',
    preview: false,
    tierOverride: null,
    malformed: false,
    reason: null as unknown as Resolution['reason'],
    productId: null,
    page,
    categorySlug: page === 'category' ? 'wigs' : null,
  } as Resolution;
  const vm = buildViewModel(s, products(), { resolution });
  return { vm, html: storeBody(vm) };
}

const FORBIDDEN = [
  'THE STORE',
  'Nothing hidden',
  'nothing added',
  'not a mock-up',
  'ONE MESSAGE',
  'FROM THE STORE',
  'Ask about your skin concern',
  'skin consultation',
  'Port Harcourt',
  'Rukpokwu',
];

describe('no internal or editorial copy reaches a shopper', () => {
  const slugs = ['velora-hair-growth', 'neria-skin', 'neria-skin-starter', 'scarves-by-nita', 'me-big-men', 'jolly-boys'];

  it('every store, every page type, carries none of it', () => {
    for (const slug of slugs) {
      const pages: (Resolution['page'])[] = ['shop', 'categories', 'category', 'cart', null];
      for (const page of pages) {
        // starter refuses category pages, so it is not asked for one
        if (slug.endsWith('starter') && (page === 'categories' || page === 'category')) continue;
        const { html } = render(slug, page);
        for (const phrase of FORBIDDEN) {
          expect(html.includes(phrase), `${slug} ${page ?? 'landing'}: ${phrase}`).toBe(false);
        }
      }
    }
  });

  it('the ordering explainer and the demo strip are gone from the source too', () => {
    const markup = readFileSync(new URL('../src/render/markup.ts', import.meta.url), 'utf8');
    expect(markup).not.toContain('Nothing hidden');
    expect(markup).not.toContain('ONE MESSAGE');
    expect(markup).not.toContain('not a mock-up');
    expect(markup).not.toContain('FROM THE STORE');
    expect(markup).not.toContain('class="steps"');
  });

  it('"shop the collection" is a single call to action, never a repeated band', () => {
    for (const slug of slugs) {
      for (const page of [null, 'shop', 'cart'] as (Resolution['page'])[]) {
        const { html } = render(slug, page);
        const hits = html.toLowerCase().match(/shop the collection/g) ?? [];
        expect(hits.length, `${slug} ${page ?? 'landing'}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('the pickup band only exists because the store wrote a note', () => {
    const blank = render('scarves-by-nita', null, {
      pickup_note: null,
      pickup_line: 'INTERNAL: should customers drop by his school??',
    } as Partial<Store>);
    expect(blank.html).not.toContain('INTERNAL');
    expect(blank.html).not.toContain('drop by his school');

    const written = render('scarves-by-nita', null, {
      pickup_note: 'Weekdays 10am to 6pm, call before you come.',
    } as Partial<Store>);
    expect(written.html).toContain('Weekdays 10am to 6pm');
  });
});

describe('the cart page', () => {
  it('renders exactly one cart heading and no consultation or marketing copy', () => {
    const { html } = render('scarves-by-nita', 'cart');
    const heading = html.match(/<h[12][^>]*id="cart-title"[^>]*>([^<]*)</);
    expect(heading).not.toBeNull();
    expect(heading?.[1].trim()).toBe('Your cart');
    expect((html.match(/id="cart-title"/g) ?? []).length).toBe(1);
    // one heading for the page, so the document is not "YOUR BASKET" + "Cart"
    expect((html.match(/Your basket/gi) ?? []).length).toBe(0);
    expect(html).not.toContain('consult');
    expect(html).not.toContain('THE STORE');
    expect(html).not.toContain('ONE MESSAGE');
    // the way back and the order are still there
    expect(html).toContain('Continue shopping');
    expect(html).toContain('Empty cart');
    expect(html).toContain('data-cart-checkout');
  });

  it('carries the store identity the message is built from', () => {
    const { html } = render('scarves-by-nita', 'cart');
    expect(html).toContain('data-store="Velora Hair"');
    expect(html).toContain('data-number="2349049787588"');
    expect(html).toContain('data-slug="scarves-by-nita"');
  });
});

describe('quick view', () => {
  it('gives each card its own product id and one shared overlay', () => {
    const { html } = render('velora-hair-growth', 'shop');
    expect(html).toContain('data-qv="p1"');
    expect(html).toContain('data-qv="p2"');
    expect(html).toContain('id="quick-view"');
    expect((html.match(/id="quick-view"/g) ?? []).length).toBe(1);
  });

  it('is offered on both tiers and every page that shows cards', () => {
    for (const [slug, page] of [
      ['velora-hair-growth', null],
      ['velora-hair-growth', 'shop'],
      ['velora-hair-growth', 'category'],
      ['neria-skin-starter', null],
      ['neria-skin-starter', 'shop'],
    ] as [string, Resolution['page']][]) {
      const { html, vm } = render(slug, page);
      expect(vm.features.quickView, `${slug} ${page ?? 'landing'}`).toBe(true);
      expect(html, `${slug} ${page ?? 'landing'}`).toContain('id="quick-view"');
      expect(html, `${slug} ${page ?? 'landing'}`).toMatch(/data-qv="p1"/);
    }
  });

  it('binds at boot, not inside the growth-only catalogue branch', () => {
    // the bug: quickView() sat inside growth(), which returns early without a
    // #product-grid, so the landing page's cards were dead.
    const boot = APP.slice(APP.lastIndexOf('function boot'));
    expect(boot).toMatch(/quickView\(\)/);
    const growthFn = APP.slice(APP.indexOf('function growth('), APP.indexOf('function quickView('));
    expect(growthFn).not.toMatch(/function quickView/);
    expect(APP).toContain("doc.getElementById('quick-view')");
  });

  it('closes on Escape and keeps the page behind it from scrolling', () => {
    expect(APP).toMatch(/Escape/);
    expect(APP).toMatch(/overflow/);
  });
});

describe('routes', () => {
  it('starter serves /shop, /p/<id> and /cart', async () => {
    stub('starter');
    for (const p of ['/shop', '/cart', '/p/p1']) {
      const res = await get(`/s/neria-skin-starter${p}`);
      expect(res.status, p).toBe(200);
    }
    const shop = await (await get('/s/neria-skin-starter/shop')).text();
    expect(shop).toContain('Adaeze Bone Straight Lace Front');
  });

  it('growth serves every page it links', async () => {
    stub('growth');
    for (const p of ['', '/shop', '/categories', '/c/wigs', '/p/p1', '/cart', '/contact']) {
      const res = await get(`/s/velora-hair-growth${p}`);
      expect(res.status, p || '/').toBe(200);
    }
  });

  it('about is served only when the store wrote about copy', async () => {
    stub('growth');
    const absent = await get('/s/velora-no-about/about');
    expect(absent.status).toBe(404);

    stub('growth', { theme: { about: 'The store started in 2019, one bundle at a time.' } as never });
    const res = await get('/s/velora-with-about/about');
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('The store started in 2019');
    // and only then is it linked in the nav
    const landing = await (await get('/s/velora-with-about')).text();
    expect(landing).toContain('/s/velora-with-about/about');
  });

  it('growth nav links the contact page, not an anchor', async () => {
    const landing = await (await get('/s/velora-hair-growth')).text();
    expect(landing).toContain('/s/velora-hair-growth/contact');
  });
});

describe('a hidden product', () => {
  it('is not shown and cannot be opened or added', async () => {
    stub('growth');
    const shop = await (await get('/s/velora-hair-growth/shop')).text();
    expect(shop).not.toContain('Hidden Piece');
    const page = await get('/s/velora-hair-growth/p/p3');
    expect(page.status).toBe(404);
  });
});

describe('a draft store on a live route', () => {
  it('serves nothing but the closed notice', async () => {
    stub('growth', { status: 'draft' });
    const res = await get('/s/velora-draft-store');
    expect(res.status).toBe(404);
    const body = await res.text();
    expect(body).not.toContain('Adaeze Bone Straight Lace Front');
    expect(body).not.toContain('data-qv=');
  });
});

describe('the WhatsApp order', () => {
  const lines = <CartLine[]><unknown>[
    { id: 'p1', name: 'Adaeze Bone Straight', price: 285000, priceLabel: null, qty: 2 },
    { id: 'p2', name: 'Closure Frontal', price: 114000, priceLabel: null, qty: 1 },
  ];

  it('names the store, each line with its quantity and line total', () => {
    const msg = buildCartMessage({ storeName: 'Velora Hair', lines, currency: 'NGN', priceUnit: 'major' });
    expect(msg.startsWith('Hello Velora Hair,')).toBe(true);
    expect(msg).toContain('Adaeze Bone Straight x2');
    expect(msg).toContain('Closure Frontal x1');
    expect(msg).toMatch(/Total: ₦684,000/);
    expect(msg).toContain('Thank you.');
  });

  it('goes to the store’s own number, properly encoded', () => {
    const url = buildCartUrl({ storeName: 'Velora Hair', lines, currency: 'NGN', priceUnit: 'major', number: '+234 904 978 7588' });
    expect(url).toBe('https://wa.me/2349049787588?text=' + encodeURIComponent(buildCartMessage({ storeName: 'Velora Hair', lines, currency: 'NGN', priceUnit: 'major' })));
    expect(url).not.toContain(' ');
    expect(url).not.toContain('\n');
  });
});

describe('the demo badge stays where it belongs', () => {
  it('is absent on a live store and present on a demo one', async () => {
    stub('growth', { status: 'live' });
    const live = await (await get('/s/velora-live-store')).text();
    expect(live.toLowerCase()).not.toContain('fictional concept');
    expect(live.toLowerCase()).not.toContain('demo store');

    stub('growth', { status: 'live', theme: { demo: true } as never });
    const demoBody = await (await get('/s/neria-demo-store')).text();
    expect(demoBody.toLowerCase()).toContain('fictional concept');

    expect(isDemoStore(store('a', { theme: { demo: true } as never }))).toBe(true);
    expect(isDemoStore(store('a'))).toBe(false);
    expect(isDemoStore(store('a', { is_demo: false, theme: { demo: true } as never }))).toBe(false);
  });
});

describe('the quick view is shelled and bound on every page type', () => {
  const CASES: Array<[string, string, string[]]> = [
    ['growth landing', '/s/velora-qv-home', ['p1', 'p2']],
    ['growth shop', '/s/velora-qv-home/shop', ['p1', 'p2']],
    ['growth category page', '/s/velora-qv-home/c/wigs', ['p1']],
    ['starter landing', '/s/neria-qv-home', ['p1', 'p2']],
    ['starter shop route', '/s/neria-qv-home/shop', ['p1', 'p2']],
  ];

  it.each(CASES)('%s carries the overlay and a bound card', async (name, path, ids) => {
    stub('growth');
    const html = await (await get(path)).text();
    expect(html, name).toContain('id="quick-view"');
    for (const id of ids) expect(html, name).toContain(`data-qv="${id}"`);
  });

  it('binds outside the growth branch, so no page can miss it', () => {
    // The regression: quick view lived inside growth(), which returned early on
    // a page without #product-grid. The handler now sits at boot.
    const idx = APP.indexOf('function quickView');
    expect(idx).toBeGreaterThan(0);
    expect(APP.slice(idx)).toContain('data-qv');
    expect((APP.match(/quickView\(\)/g) ?? []).length).toBeGreaterThan(0);
  });
});

describe('floating nav: safe area, z-order, page clearance', () => {
  const css = readFileSync(new URL('../src/styles/app.css', import.meta.url), 'utf8');

  it('keeps the growth pill inset by the device safe area', () => {
    expect(css).toContain('env(safe-area-inset-left');
    expect(css).toContain('env(safe-area-inset-right');
    expect(css).toContain("bottom: calc(10px + env(safe-area-inset-bottom, 0px))");
  });

  it('sits below drawers, the quick view and dialogs', () => {
    const bar = css.match(/\.tabbar \{[^}]*z-index: (\d+)/);
    expect(bar?.[1]).toBe('55');
    // dialogs are in the top layer (and 200); drawers are 70/90
    expect(Number(bar?.[1])).toBeLessThan(70);
  });

  it('gives growth pages room so the cart total clears the pill', () => {
    expect(css).toContain("[data-tier='growth'] body {");
    expect(css).toMatch(/padding-bottom: calc\(96px \+ env\(safe-area-inset-bottom/s);
  });
});
