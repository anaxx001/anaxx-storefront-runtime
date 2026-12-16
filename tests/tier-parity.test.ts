
/**
 * Tier parity through the real Worker, against a stubbed PostgREST that models
 * the live grant: the publishable key can read stores.tier for live stores.
 *
 * Proves /s/<slug> serves the tier stored in the database (not the slug map),
 * that Growth gets search + chips + sort, that Starter gets none, and that no
 * public storefront read ever needs the service credential.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/server/worker';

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

interface Seen { url: string; key: string }
let seen: Seen[] = [];

function stub(dbTier: string | null) {
  seen = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const key = ((init?.headers ?? {}) as Record<string, string>).apikey ?? '';
      seen.push({ url, key });
      const json = (body: unknown) =>
        new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

      if (url.includes('/rest/v1/stores')) {
        const parsed = new URL(url);
        const select = parsed.searchParams.get('select') ?? '';
        const canReadTier = select.split(',').includes('tier');
        const store = makeStore(parsed.searchParams.get('slug')?.replace(/^eq\./, '') ?? 'x');
        store.tier = canReadTier ? dbTier : null;
        return json([store]);
      }
      if (url.includes('/rest/v1/store_products')) return json([PRODUCT]);
      return json([]);
    })
  );
}

const withSecret = { ASSETS: { fetch: async () => new Response('a') }, SUPABASE_SERVICE_KEY: SERVICE };
const noSecret = { ASSETS: { fetch: async () => new Response('a') } };

const get = (p: string, e: any = withSecret) =>
  worker.fetch(new Request(`https://anaxx-storefront-preview.pages.dev${p}`), e);

const tierQueries = () => seen.filter((s) => {
  if (!s.url.includes('/rest/v1/stores')) return false;
  return (new URL(s.url).searchParams.get('select') ?? '').split(',').includes('tier');
});

beforeEach(() => vi.unstubAllGlobals());
afterEach(() => vi.unstubAllGlobals());

describe('tier parity: database tier wins over the slug map', () => {
  it('growth in the database -> growth features on a public page, tier read with the publishable key', async () => {
    stub('growth');
    // growth keeps its filters on the real /shop page now, not the landing
    const res = await get('/s/velora-hair-t1/shop');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-anaxx-tier')).toBe('growth');
    expect(res.headers.get('x-anaxx-tier-source')).toBe('database');
    const body = await res.text();
    expect(body).toContain('data-search');
    expect(body).toContain('class="chips"');
    expect(body).toContain('id="sort"');
    expect(tierQueries().length).toBe(1);
    expect(tierQueries()[0].key).not.toBe(SERVICE);
    // neither slug is in TIER_MAP, so growth can only have come from the row
    expect(body).not.toContain(SERVICE);
  });

  it('starter in the database -> no search, no chips, no sort', async () => {
    stub('starter');
    const res = await get('/s/neria-skin-t2');
    expect(res.headers.get('x-anaxx-tier')).toBe('starter');
    expect(res.headers.get('x-anaxx-tier-source')).toBe('database');
    const body = await res.text();
    expect(body).not.toContain('data-search');
    expect(body).not.toContain('class="chips"');
    expect(body).not.toContain('id="sort"');
  });

  it('public database tier reads do not depend on the service secret', async () => {
    stub('growth');
    const res = await get('/s/velora-hair-t3', noSecret);
    expect(res.headers.get('x-anaxx-tier-source')).toBe('database');
    expect(res.headers.get('x-anaxx-tier')).toBe('growth');
    expect(tierQueries().length).toBe(1);
    expect(tierQueries()[0].key).not.toBe(SERVICE);
  });

  it('no service secret: a slug in the public map still gets its mapped tier', async () => {
    stub(null);
    const res = await get('/s/neria-skin-growth', noSecret);
    expect(res.headers.get('x-anaxx-tier')).toBe('growth');
    expect(res.headers.get('x-anaxx-tier-source')).toBe('map');
    expect(tierQueries().length).toBe(1);
  });

  it('a map-growth slug served as starter by the database is not upgraded by the map', async () => {
    stub('starter');
    const res = await get('/s/velora-hair-growth-t4');
    expect(res.headers.get('x-anaxx-tier')).toBe('starter');
    expect(await res.text()).not.toContain('data-search');
  });
});
