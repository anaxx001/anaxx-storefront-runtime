import { existsSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { skinGrowthRoute, skinMountFor } from '../src/wig/skin';
import { skinStarterRoute, skinStarterMountFor } from '../src/wig/skin-starter';
import { wigStarterRoute, starterMountFor } from '../src/wig/starter';
import { wigRoute } from '../src/wig/serve';
import type { WigEnv } from '../src/wig/serve';

/**
 * __layer/new.json is the only newness source for the client harness, so it has
 * to be three things at once: store-filtered, computed from the product's own
 * created_at, and refused for a store that is not on that template.
 */

const PUBLIC_DIR = path.join(process.cwd(), 'public');
const ASSETS: WigEnv['ASSETS'] = {
  fetch: async (request: Request) => {
    const file = path.join(PUBLIC_DIR, new URL(request.url).pathname.replace(/^\//, ''));
    if (!file.startsWith(PUBLIC_DIR) || !existsSync(file)) return new Response('not found', { status: 404 });
    return new Response(readFileSync(file), { status: 200 });
  },
};
const env = { ASSETS, SUPABASE_SERVICE_KEY: 'test-service-key' } as unknown as WigEnv;

const hoursAgo = (n: number) => new Date(Date.now() - n * 3600 * 1000).toISOString();

const GROWTH = {
  id: 'store-growth',
  name: 'Growth Skin',
  slug: 'growth-skin',
  tagline: null,
  logo_url: null,
  theme: JSON.stringify({ template: 'skin-growth' }),
  currency: 'NGN',
  whatsapp_number: null,
  status: 'live',
  tier: 'growth',
};
const SKIN_STARTER = { ...GROWTH, id: 'store-skin-starter', slug: 'skin-starter-store', theme: JSON.stringify({ template: 'skin-starter' }), tier: 'starter' };
const WIG_GROWTH = { ...GROWTH, id: 'store-wig-growth', slug: 'wig-growth-store', theme: JSON.stringify({ template: 'wig' }), tier: 'growth' };
const WIG_STARTER = { ...GROWTH, id: 'store-wig-starter', slug: 'wig-starter-store', theme: JSON.stringify({ template: 'wig-starter' }), tier: 'starter' };

function product(storeId: string, slug: string, createdAt: string) {
  return {
    id: `p-${slug}`,
    store_id: storeId,
    slug,
    name: slug,
    description: '',
    price: 1000,
    price_was: null,
    currency: 'NGN',
    category: 'Serums',
    image_url: null,
    images: [],
    stock_status: 'in_stock',
    is_visible: true,
    sort_order: 1,
    created_at: createdAt,
  };
}

const ROWS = [
  product(GROWTH.id, 'fresh', hoursAgo(2)),
  product(GROWTH.id, 'old', hoursAgo(200)),
  // Another store's row, returned because the query filter is asserted in the stub.
  product('store-someone-else', 'foreign', hoursAgo(1)),
];

let requested: string[] = [];

function stubDatabase(stores: unknown[]) {
  requested = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      requested.push(url);
      if (url.includes('/rest/v1/stores')) {
        // Same discipline as the products stub: honour the slug filter, so one
        // store's mount can never resolve to another store's row.
        const slugMatch = /slug=eq\.([^&]+)/.exec(url);
        const wantedSlug = slugMatch ? decodeURIComponent(slugMatch[1] as string) : null;
        const hits = wantedSlug
          ? (stores as { slug: string }[]).filter((row) => row.slug === wantedSlug)
          : stores;
        return new Response(JSON.stringify(hits), { status: 200 });
      }
      if (url.includes('/rest/v1/store_products')) {
        // Honour the store filter the way PostgREST would, so a filtered query
        // can never carry another store's product.
        const match = /store_id=eq\.([^&]+)/.exec(url);
        const wanted = match ? decodeURIComponent(match[1] as string) : null;
        const rows = wanted
          ? [product(wanted, 'fresh', hoursAgo(2)), product(wanted, 'old', hoursAgo(200)), ROWS[2] as (typeof ROWS)[number]]
          : ROWS;
        return new Response(JSON.stringify(rows), { status: 200 });
      }
      return new Response('[]', { status: 200 });
    })
  );
}

beforeEach(() => vi.unstubAllGlobals());
afterEach(() => vi.unstubAllGlobals());

describe('__layer/new.json', () => {
  it('serves the growth store only its own rows with server-decided newness', async () => {
    stubDatabase([GROWTH]);
    const url = new URL(`https://runtime.example${skinMountFor(GROWTH.slug)}/__layer/new.json?preview=1`);
    const res = await skinGrowthRoute(new Request(url), url, env);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-anaxx-store')).toBe(GROWTH.slug);
    const body = (await res.json()) as { store: string; window_hours: number; products: Array<{ slug: string; is_new: boolean }> };
    expect(body.store).toBe(GROWTH.slug);
    expect(body.window_hours).toBe(72);
    expect(body.products.map((p) => p.slug)).toEqual(['fresh', 'old']);
    expect(body.products.find((p) => p.slug === 'fresh')?.is_new).toBe(true);
    expect(body.products.find((p) => p.slug === 'old')?.is_new).toBe(false);
    // The product read is scoped to this store, not a global catalogue read.
    const productCall = requested.find((u) => u.includes('store_products'));
    expect(productCall).toContain(`store_id=eq.${GROWTH.id}`);
  });

  it('refuses the route to a store that is not on that template', async () => {
    stubDatabase([WIG_STARTER]);
    const url = new URL(`https://runtime.example${skinMountFor(WIG_STARTER.slug)}/__layer/new.json?preview=1`);
    const res = await skinGrowthRoute(new Request(url), url, env);
    expect(res.status).toBe(404);
  });

  it('serves the skincare starter route from the same store-scoped rows', async () => {
    stubDatabase([SKIN_STARTER]);
    const url = new URL(`https://runtime.example${skinStarterMountFor(SKIN_STARTER.slug)}/__layer/new.json?preview=1`);
    const res = await skinStarterRoute(new Request(url), url, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { store: string; products: Array<{ slug: string; is_new: boolean }> };
    expect(body.store).toBe(SKIN_STARTER.slug);
    expect(body.products.every((p) => p.slug !== 'foreign')).toBe(true);
  });

  it('serves the wig starter route and hides nothing that is actually fresh', async () => {
    stubDatabase([WIG_STARTER]);
    const mount = starterMountFor(WIG_STARTER.slug);
    const url = new URL(`https://runtime.example${mount}/__layer/new.json?preview=1`);
    const res = await wigStarterRoute(new Request(url), url, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { window_hours: number; products: Array<{ slug: string; is_new: boolean }> };
    expect(body.window_hours).toBe(72);
    const fresh = body.products.find((p) => p.slug === 'fresh');
    expect(fresh?.is_new).toBe(true);
  });

  it('serves the wig growth route with the same store-scoped window', async () => {
    stubDatabase([WIG_GROWTH]);
    const res = await wigRoute(
      new Request(`https://anaxx.test/tpl/wig-growth-store/__layer/new.json`),
      new URL(`https://anaxx.test/tpl/wig-growth-store/__layer/new.json`),
      env
    );
    expect(res).not.toBeNull();
    const body = (await res!.json()) as { store: string; window_hours: number; products: { slug: string; is_new: boolean }[] };
    expect(body.store).toBe('wig-growth-store');
    expect(body.window_hours).toBe(72);
    expect(body.products.map((p) => p.slug)).toEqual(['fresh', 'old']);
    expect(body.products.find((p) => p.slug === 'fresh')?.is_new).toBe(true);
    expect(body.products.find((p) => p.slug === 'old')?.is_new).toBe(false);
  });

  it('refuses the wig growth newness route for a starter store', async () => {
    const res = await wigRoute(
      new Request(`https://anaxx.test/tpl/wig-starter-store/__layer/new.json`),
      new URL(`https://anaxx.test/tpl/wig-starter-store/__layer/new.json`),
      env
    );
    expect(res?.status).toBe(404);
  });
});
