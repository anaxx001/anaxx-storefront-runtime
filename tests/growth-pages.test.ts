/**
 * Growth storefront pages: the four real routes, and the line between tiers.
 *
 * Growth stores serve /shop, /categories, /c/<slug> and /cart as their own
 * documents. Starter stores keep the single page they always had, so a starter
 * URL that asks for a growth page redirects home instead of 404ing on a page
 * that only exists for the other tier. The WhatsApp handoff composition is not
 * touched by the move: the cart page carries exactly the hooks the single-page
 * cart section carries, because it is the same cart code underneath.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/server/worker';
import { buildViewModel } from '../src/lib/view-model';
import { storeBody } from '../src/render/markup';
import { resolveTenant } from '../src/lib/resolve';
import type { Product, Store } from '../src/lib/types';

const SERVICE = 'sb_secret_service_only_0000';

const makeStore = (slug: string) => ({
  id: 'store-fixed',
  name: 'Velora Hair',
  slug,
  tagline: 'Wigs',
  logo_url: null,
  theme: null,
  currency: 'NGN',
  whatsapp_number: '2349049787588',
  status: 'live',
  tier: null as string | null,
});

const PRODUCT = {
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
};

function stub(dbTier: string | null) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const key = ((init?.headers ?? {}) as Record<string, string>).apikey ?? '';
      const json = (body: unknown) =>
        new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
      if (url.includes('select=tier')) return json(key === SERVICE && dbTier ? [{ tier: dbTier }] : []);
      if (url.includes('/rest/v1/stores')) return json([makeStore(url.match(/slug=eq\.([^&]+)/)?.[1] ?? 'x')]);
      if (url.includes('/rest/v1/store_products')) return json([PRODUCT]);
      return json([]);
    })
  );
}

const env = { ASSETS: { fetch: async () => new Response('a') }, SUPABASE_SERVICE_KEY: SERVICE };
const get = (p: string) => worker.fetch(new Request(`https://anaxx-storefront-preview.pages.dev${p}`), env as never);

beforeEach(() => stub('growth'));
afterEach(() => vi.unstubAllGlobals());

describe('growth has the four real pages', () => {
  it('/shop is the full catalogue, with filters, sort and search', async () => {
    const res = await get('/s/velora-hair-growth/shop');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-anaxx-tier')).toBe('growth');
    const body = await res.text();
    expect(body).toContain('data-search');
    expect(body).toContain('class="chips"');
    expect(body).toContain('id="sort"');
    expect(body).toContain('/s/velora-hair-growth/cart');
  });

  it('/categories is a category index that links into each category page', async () => {
    const res = await get('/s/velora-hair-growth/categories');
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('/s/velora-hair-growth/c/wigs');
    expect(body).toContain('Categories');
  });

  it('/c/<slug> is one category with its own title and a way back', async () => {
    const res = await get('/s/velora-hair-growth/c/wigs');
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('Wigs');
    expect(body).toContain('/s/velora-hair-growth/categories');
    // the category page still sells: the product card is on it
    expect(body).toContain('Adaeze Bone Straight Lace Front');
  });

  it('/cart is its own page, not a section at the bottom of the listing', async () => {
    const res = await get('/s/velora-hair-growth/cart');
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('id="cart"');
    expect(body).toContain('/s/velora-hair-growth/shop');
  });

  it('the landing stays a landing: no catalogue toolbar, links into the pages', async () => {
    const res = await get('/s/velora-hair-growth');
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).not.toContain('data-search');
    expect(body).toContain('/s/velora-hair-growth/shop');
    expect(body).toContain('/s/velora-hair-growth/categories');
  });

  it('starter serves its supporting routes and bounces the growth-only ones', async () => {
    stub('starter');
    // /shop and /cart resolve: a shared link or a cart button must land on a
    // real page, never a redirect back to the landing.
    for (const p of ['/shop', '/cart']) {
      const res = await get(`/s/neria-skin-starter${p}`);
      expect(res.status, p).toBe(200);
    }
    // Category pages stay growth-only: the documented 302 to the landing.
    for (const p of ['/categories', '/c/wigs']) {
      const res = await get(`/s/neria-skin-starter${p}`);
      expect(res.status, p).toBe(302);
      expect(res.headers.get('location')).toContain('/s/neria-skin-starter');
      expect(res.headers.get('location')).not.toContain(p);
    }
  });
});

describe('the cart page keeps the WhatsApp handoff exactly as it was', () => {
  const store = (tier: string): Store =>
    ({
      id: 'st-1',
      name: 'Velora Hair',
      slug: 'velora-hair-growth',
      tagline: 'Wigs',
      logo_url: null,
      theme: null,
      currency: 'NGN',
      whatsapp_number: '2349049787588',
      status: 'live',
      tier,
    }) as Store;
  const product = (): Product =>
    ({
      id: 'p-1',
      name: 'Bone Straight',
      description: 'A bundle.',
      price: 285000,
      price_was: null,
      currency: 'NGN',
      category: 'Wigs',
      image_url: null,
      images: null,
      stock_status: 'in_stock',
      sort_order: 1,
    }) as Product;
  const resolution = (page: 'shop' | 'categories' | 'cart' | 'category' | null) => ({
    slug: 'velora-hair-growth',
    source: 'path' as const,
    preview: false,
    tierOverride: null,
    host: 'anaxx-storefront-preview.pages.dev',
    malformed: false,
    reason: null,
    page,
    categorySlug: page === 'category' ? 'wigs' : null,
  });

  const hooks = (html: string) =>
    new Set(Array.from(html.matchAll(/data-(wa[-a-z]*|cart[-a-z]*)/g)).map((m) => m[1]));

  it('composes from the same cart hooks on /cart as on the single page', () => {
    const single = storeBody(
      buildViewModel(store('starter'), [product()], { resolution: resolution(null) as never })
    );
    const cartPage = storeBody(
      buildViewModel(store('growth'), [product()], { resolution: resolution('cart') as never })
    );
    const wa = /wa\.me\/2349049787588[^"']*/;
    expect(single.match(wa)?.[0]).toBeTruthy();
    expect(cartPage.match(wa)?.[0]).toBe(single.match(wa)?.[0]);
    for (const hook of hooks(single)) {
      expect(hooks(cartPage).has(hook), `cart page lost data-${hook}`).toBe(true);
    }
  });

  it('a category page parses its own slug and a starter ignores it', () => {
    const at = (pathname: string) =>
      resolveTenant({ hostname: 'anaxx-storefront-preview.pages.dev', pathname, search: '' });
    expect(at('/s/velora-hair-growth/c/wigs').page).toBe('category');
    expect(at('/s/velora-hair-growth/c/wigs').categorySlug).toBe('wigs');
    expect(at('/s/velora-hair-growth/shop').page).toBe('shop');
    expect(at('/s/velora-hair-growth').page).toBe(null);
  });
});
