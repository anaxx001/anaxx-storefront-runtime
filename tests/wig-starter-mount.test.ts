/**
 * The preview asset mount, proven through the Worker's own routing.
 *
 * A draft store's page is only reachable with ?preview=1, and the browser then
 * asks for the template's bundle, stylesheet, config and fonts with no query
 * string at all. Those requests therefore carry the flag in the path
 * (/tpl-starter/<slug>/p/…) and the route strips it before touching the copied
 * tree, which stays byte-identical on disk.
 */

import { readFileSync, existsSync } from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/server/worker';
import { generateStoreConfig, starterMountFor, starterPublicPathFor, storeRowFor } from '../src/wig/starter';

const PREVIEW_SECRET = 'sb_sec_starter_preview_0000';
const SLUG = 'starter-qa-test';
const MOUNT = starterMountFor(SLUG);

const STORE = {
  id: 'store-starter',
  name: 'Starter QA Test',
  slug: SLUG,
  tagline: 'Test wigs',
  logo_url: null,
  theme: JSON.stringify({ template: 'wig-starter' }),
  currency: 'NGN',
  whatsapp_number: '2340000000000',
  status: 'draft',
  tier: 'starter',
};

const PRODUCT = {
  store_id: 'store-starter',
  id: 'p1',
  name: 'Demo Wig',
  description: 'A wig.',
  price: 1250000,
  price_was: null,
  currency: 'NGN',
  category: 'Wigs',
  image_url: `/tpl-starter/starter-qa-test/images/p-test.jpg`,
  images: [`/tpl-starter/starter-qa-test/images/p-test.jpg`],
  stock_status: 'in_stock',
  is_visible: true,
  sort_order: 1,
};

let seen: string[] = [];

function stubData() {
  seen = [];
  const fetchStub = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    seen.push(url);
    if (url.includes('/rest/v1/stores')) {
      return new Response(JSON.stringify([STORE]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.includes('/rest/v1/store_products')) {
      return new Response(JSON.stringify([PRODUCT]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetchStub);
}

const PUBLIC_DIR = path.join(process.cwd(), 'public');

/* Serve the real copied tree, so a path that resolves here is a file that
   really ships in the build. Nothing is rewritten. */
const ASSETS = {
  fetch: async (req: Request) => {
    const p = new URL(req.url).pathname;
    if (!p.startsWith('/wig-starter/') && !p.startsWith('/wig-layer/') && !p.startsWith('/wig-starter-layer/')) {
      return new Response('not found', { status: 404 });
    }
    const file = path.join(PUBLIC_DIR, p.replace(/^\//, ''));
    if (!existsSync(file)) return new Response('not found', { status: 404 });
    const body = readFileSync(file);
    const type = file.endsWith('.js')
      ? 'text/javascript; charset=utf-8'
      : file.endsWith('.css')
        ? 'text/css; charset=utf-8'
        : file.endsWith('.woff2')
          ? 'font/woff2'
          : file.endsWith('.html')
            ? 'text/html; charset=utf-8'
            : 'application/octet-stream';
    return new Response(body, { status: 200, headers: { 'content-type': type } });
  },
};

const env = { ASSETS, SUPABASE_SERVICE_KEY: PREVIEW_SECRET } as any;

function get(p: string): Promise<Response> {
  return worker.fetch(new Request(`https://anaxx-storefront-preview.pages.dev${p}`), env);
}

beforeEach(() => {
  vi.unstubAllGlobals();
  stubData();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the starter preview asset mount', () => {
  it('normalises valid local and international WhatsApp numbers before checkout config', () => {
    const local = { ...STORE, whatsapp_number: '0703 123 4567' };
    const international = { ...STORE, whatsapp_number: '+234 703 123 4567' };
    expect(generateStoreConfig(local, MOUNT, false, 'https://runtime.example'))
      .toContain('whatsapp: "2347031234567"');
    expect(generateStoreConfig(international, MOUNT, false, 'https://runtime.example'))
      .toContain('whatsapp: "2347031234567"');
    expect(storeRowFor(local).whatsapp_number).toBe('2347031234567');
    expect(storeRowFor({ ...STORE, whatsapp_number: 'not a number' }).whatsapp_number).toBeNull();
  });

  it('serves the bundle, stylesheet, config and fonts under /p/ with no query string', async () => {
    const cases: Array<[string, string]> = [
      [`${MOUNT}/p/assets/index-eeFaJRRL.js`, 'text/javascript'],
      [`${MOUNT}/p/assets/index-LgULgtdx.css`, 'text/css'],
      [`${MOUNT}/p/assets/js/store-config.js`, 'text/javascript'],
      [`${MOUNT}/p/fonts/dmsans-400-normal.woff2`, 'font/woff2'],
      [`${MOUNT}/p/__layer/starter.css`, 'text/css'],
      [`${MOUNT}/p/__layer/pin.css`, 'text/css'],
      [`${MOUNT}/p/__layer/wishlist.js`, 'text/javascript'],
    ];
    for (const [p, type] of cases) {
      const res = await get(p);
      expect(res.status, `${p} -> ${res.status}`).toBe(200);
      expect(res.headers.get('content-type') ?? '').toContain(type);
    }
  });

  it('refuses the same path without /p/ and without preview for a draft store', async () => {
    for (const p of [`${MOUNT}/assets/index-eeFaJRRL.js`, `${MOUNT}/assets/js/store-config.js`, `${MOUNT}/assets/index-LgULgtdx.css`, `${MOUNT}/fonts/dmsans-400-normal.woff2`]) {
      const res = await get(p);
      expect(res.status, `${p} -> ${res.status}`).toBe(404);
    }
  });

  it('strips the segment, so the copied file served under /p/ is the one on disk', async () => {
    const plain = await get(`${MOUNT}/p/assets/index-eeFaJRRL.js`);
    const preview = await get(`${MOUNT}/assets/index-eeFaJRRL.js?preview=1`);
    const disk = readFileSync(path.join(PUBLIC_DIR, 'wig-starter', 'assets', 'index-eeFaJRRL.js'), 'utf8');
    // the untouched copy on disk still carries the sample store's own key
    expect(disk).toContain('velora.cart.v1');
    for (const res of [plain, preview]) {
      const body = await res.text();
      expect(/elora/i.test(body)).toBe(false);
      expect(body).not.toContain('velora.cart.v1');
      expect(body).toContain(`/s/${SLUG}`);
    }
  });

  it('points the page at the /p/ mount and gives the template a preview bridge', async () => {
    const res = await get(`/s/${SLUG}?preview=1`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(`${MOUNT}/p/assets/`);
    expect(html).toContain(`${MOUNT}/p/__layer/starter.css`);
    expect(html).toContain(`${MOUNT}/p/__layer/wishlist.js`);
    expect(html).not.toContain(`${MOUNT}/assets/`);
    expect(html).not.toContain(PREVIEW_SECRET);
    const config = await (await get(`${MOUNT}/p/assets/js/store-config.js`)).text();
    expect(config).toContain(`/__db/preview`);
    expect(config).not.toContain(PREVIEW_SECRET);
  });

  it('repoints a product image stored against the plain mount at the /p/ one', async () => {
    const res = await get(`${MOUNT}/p/__db/preview/rest/v1/store_products?store_id=eq.store-starter`);
    expect(res.status).toBe(200);
    const rows = await res.json();
    expect(rows[0].image_url).toBe(`${MOUNT}/p/images/p-test.jpg`);
    expect(rows[0].images[0]).toBe(`${MOUNT}/p/images/p-test.jpg`);

    const plain = await (await get(`${MOUNT}/__db/preview/rest/v1/store_products?store_id=eq.store-starter`)).json();
    expect(plain[0].image_url).toBe(`${MOUNT}/p/images/p-test.jpg`);
  });

  it('keeps the public mount unchanged for a live store', async () => {
    const live = { ...STORE, status: 'live' };
    vi.unstubAllGlobals();
    seen = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        seen.push(url);
        const rows = url.includes('/rest/v1/stores') ? [live] : url.includes('/rest/v1/store_products') ? [PRODUCT] : [];
        return new Response(JSON.stringify(rows), { status: 200, headers: { 'content-type': 'application/json' } });
      })
    );
    const res = await get(`/s/${SLUG}`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(`${MOUNT}/assets/`);
    expect(html).not.toContain(`${MOUNT}/p/assets/`);
    expect((await get(`${MOUNT}/assets/index-eeFaJRRL.js`)).status).toBe(200);
  });
});

/* The lean page set, proven through the Worker: this is the bundle and the page
   a phone actually receives, not the file on disk. */
describe('the served starter is trimmed to the lean page set', () => {
  it('serves a bundle with the removed routes cut out and the kept ones in place', async () => {
    const res = await get(`${MOUNT}/p/assets/index-eeFaJRRL.js`);
    expect(res.status).toBe(200);
    const js = await res.text();
    for (const dead of ['path:"/collections"', 'path:"/about"', 'path:"/contact"']) {
      expect(js, `route survived: ${dead}`).not.toContain(dead);
    }
    for (const alive of ['path:"/product/:slug"', 'path:"/shop"', 'path:"/checkout"']) {
      expect(js, `route missing: ${alive}`).toContain(alive);
    }
    expect(js).toContain('Ad=[{label:"Home",to:"/"},{label:"Shop",to:"/shop"}]');
    expect(js).not.toContain('children:"Collections"');
    // still this store's own build, not another store's
    expect(js).toContain('/s/starter-qa-test');
    expect(js).toContain('"starter-qa-test.store-starter.cart.v1"');
  });

  it('serves the page with the layer that paints the badge and retargets dead links', async () => {
    const res = await get(`/s/${SLUG}?preview=1`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('__layer/starter.css');
    expect(html).toContain('__layer/wishlist.js');
    const js = await (await get(`${MOUNT}/p/__layer/wishlist.js`)).text();
    expect(js).toContain('retargetRemovedLinks');
    expect(js).toContain("dock.appendChild(bag)");
  });
});
