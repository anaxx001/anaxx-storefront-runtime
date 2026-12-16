/**
 * Server-side preview credential, proven end to end against a stubbed PostgREST.
 *
 * The contract under test is the ORDER the Worker works in:
 *   resolve slug  ->  gate on status (+ preview flag)  ->  only then products.
 *
 * A draft store without ?preview=1 must be refused AND must not issue a single
 * store_products query, otherwise the gate is cosmetic.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker, { previewCredential } from '../src/server/worker';

const PREVIEW_SECRET = 'sb_secret_TEST_ONLY_preview_credential_000000000000';

const STORE = {
  id: 'store-aaaa',
  name: 'Draft Store',
  slug: 'draft-one',
  tagline: 'Skincare, tested',
  logo_url: null,
  theme: null,
  currency: 'NGN',
  whatsapp_number: '2348000000001',
  status: 'draft',
  tier: 'growth',
};

const PRODUCT = {
  store_id: 'store-aaaa',
  id: 'prod-1111',
  name: 'Glow Serum',
  description: 'A serum.',
  price: 1200000,
  price_was: null,
  currency: 'NGN',
  category: 'Face Care',
  image_url: null,
  images: [],
  stock_status: 'in_stock',
  is_visible: true,
  sort_order: 1,
};

interface Seen {
  url: string;
  apiKey: string;
}

let seen: Seen[] = [];

function stubData(opts: { store: typeof STORE | null; products?: number; leakDraft?: boolean }) {
  seen = [];
  const fetchStub = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const apikey = headers.apikey ?? '';
    seen.push({ url, apiKey: apikey });
    if (url.includes('/rest/v1/stores')) {
      // Model the real anon RLS policy: status='live' only. The service key
      // sees the row as well. `leakDraft` simulates a policy hole so the gate
      // itself is proven, not just the policy.
      const visible =
        opts.store && (opts.leakDraft || apikey === PREVIEW_SECRET ? opts.store.status === 'draft' || true : opts.store.status === 'live');
      return new Response(JSON.stringify(opts.store && visible ? [opts.store] : []), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.includes('/rest/v1/store_products')) {
      const rows = opts.products === 0 ? [] : [PRODUCT];
      return new Response(JSON.stringify(rows), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetchStub);
}

const env = {
  ASSETS: { fetch: async () => new Response('asset', { status: 200 }) },
  SUPABASE_SERVICE_KEY: PREVIEW_SECRET,
};

const envNoSecret = {
  ASSETS: { fetch: async () => new Response('asset', { status: 200 }) },
};

function get(pathAndQuery: string, e: typeof env = env): Promise<Response> {
  return worker.fetch(new Request(`https://anaxx-storefront-preview.pages.dev${pathAndQuery}`), e);
}

const productQueries = () => seen.filter((s) => s.url.includes('/rest/v1/store_products'));

beforeEach(() => {
  vi.unstubAllGlobals();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('preview credential selection', () => {
  it('is only offered to a request that resolved with the preview flag', () => {
    expect(previewCredential(false, env)).toBeUndefined();
    expect(previewCredential(true, env)).toBe(PREVIEW_SECRET);
  });

  it('is not offered when the deployment holds no secret (fails closed)', () => {
    expect(previewCredential(true, envNoSecret as any)).toBeUndefined();
    expect(previewCredential(true, { SUPABASE_SERVICE_KEY: '   ' } as any)).toBeUndefined();
  });
});

describe('resolve -> gate -> products ordering', () => {
  it('draft without preview: 404 and zero product queries', async () => {
    stubData({ store: STORE });
    const res = await get('/s/draft-one');
    expect(res.status).toBe(404);
    expect(productQueries().length).toBe(0);
    // the row was read with the publishable key, never the service key
    expect(seen.every((s) => s.apiKey !== PREVIEW_SECRET)).toBe(true);
    const body = await res.text();
    expect(body).not.toContain('Glow Serum');
    expect(body).not.toContain(PREVIEW_SECRET);
  });

  it('draft row that leaks past the policy is still refused, zero product queries', async () => {
    stubData({ store: STORE, leakDraft: true });
    const res = await get('/s/draft-leak');
    expect(res.status).toBe(404);
    expect(res.headers.get('x-anaxx-products')).toBe('skipped');
    expect(productQueries().length).toBe(0);
    expect(await res.text()).not.toContain('Glow Serum');
  });

  it('draft with preview=1: 200 with products, read with the service credential', async () => {
    stubData({ store: STORE });
    const res = await get('/s/draft-one?preview=1');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-anaxx-products')).toBe('fetched');
    expect(res.headers.get('x-anaxx-credential')).toBe('preview-service');
    const body = await res.text();
    expect(body).toContain('Glow Serum');
    expect(body).toContain('Draft Store');
    expect(productQueries().length).toBe(1);
    expect(productQueries()[0].apiKey).toBe(PREVIEW_SECRET);
    expect(seen.filter((s) => s.url.includes('/rest/v1/stores'))[0].apiKey).toBe(PREVIEW_SECRET);
    // the credential is used, never emitted
    expect(body).not.toContain(PREVIEW_SECRET);
    expect(res.headers.get('x-anaxx-credential')).not.toContain(PREVIEW_SECRET);
  });

  it('preview=1 on a deployment with no secret stays refused: 404, zero product queries', async () => {
    stubData({ store: STORE });
    const res = await get('/s/draft-one-no-key?preview=1', envNoSecret as typeof env);
    expect(res.status).toBe(404);
    expect(productQueries().length).toBe(0);
  });

  it('unknown slug is 404 and never queries products', async () => {
    stubData({ store: null });
    const res = await get('/s/does-not-exist?preview=1');
    expect(res.status).toBe(404);
    expect(productQueries().length).toBe(0);
    const body = await res.text();
    expect(body).toContain('No store at');
    expect(body).not.toContain(PREVIEW_SECRET);
  });

  it('a live store is served on the public path with the publishable key', async () => {
    stubData({ store: { ...STORE, status: 'live', slug: 'live-one' } });
    const res = await get('/s/live-one');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-anaxx-credential')).toBe('publishable');
    expect(seen.every((s) => s.apiKey !== PREVIEW_SECRET)).toBe(true);
  });

  it('a live store with no tier never falls back to the service credential', async () => {
    stubData({ store: { ...STORE, status: 'live', slug: 'tierless-live', tier: null } });
    const res = await get('/s/tierless-live');
    expect(res.status).toBe(200);
    expect(seen.every((s) => s.apiKey !== PREVIEW_SECRET)).toBe(true);
  });

  it('an empty catalogue renders 200, not an error', async () => {
    stubData({ store: { ...STORE, status: 'live', slug: 'empty-one' }, products: 0 });
    const res = await get('/s/empty-one');
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).not.toContain(PREVIEW_SECRET);
  });
});

describe('the built bundle never carries the credential', () => {
  const distFile = (f: string) => path.resolve(process.cwd(), 'dist', f);

  it('worker and client bundles contain the env NAME but no secret value', () => {
    const realKeyFile = path.resolve(process.cwd(), '.preview-key.local');
    const realKey = existsSync(realKeyFile) ? readFileSync(realKeyFile, 'utf8').trim() : '';
    const files = ['_worker.js', 'assets/app.js'].filter((f) => existsSync(distFile(f)));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const text = readFileSync(distFile(f), 'utf8');
      expect(text).not.toMatch(/sb_secret_[A-Za-z0-9_-]{8,}/);
      if (realKey) expect(text.includes(realKey)).toBe(false);
      expect(text.includes(PREVIEW_SECRET)).toBe(false);
    }
    const workerText = readFileSync(distFile('_worker.js'), 'utf8');
    expect(workerText).toContain('SUPABASE_SERVICE_KEY');
  });

  it('no inline script or HTML in dist carries a secret-shaped key', () => {
    const html = readFileSync(distFile('index.html'), 'utf8');
    expect(html).not.toMatch(/sb_secret_[A-Za-z0-9_-]{8,}/);
    const assetsDir = path.resolve(process.cwd(), 'dist', 'assets');
    for (const f of existsSync(assetsDir) ? readFileSync(path.join(assetsDir, 'app.js'), 'utf8') && ['app.js'] : []) {
      const text = readFileSync(path.join(assetsDir, f), 'utf8');
      expect(text).not.toMatch(/sb_secret_[A-Za-z0-9_-]{8,}/);
    }
  });
});
