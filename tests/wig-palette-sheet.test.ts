/**
 * The palette sheet route, proven against a stubbed PostgREST.
 *
 * The failure this pins down: the page route read a draft store with the
 * service credential and rendered it, while /tpl/<slug>/__layer/palette.css
 * refetched the same row with the publishable key, so a store whose page
 * rendered fine answered "No such store." (draft) or "Store is not on the wig
 * growth template." (tier invisible to the anon role).
 *
 * The one rule: a URL under /tpl/<slug>/ must resolve the row exactly as the
 * page does, or one of them is wrong.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { wigRoute } from '../src/wig/serve';

const PREVIEW_SECRET = 'sb_sec...0000';

/** A draft wig-master store: the live incident's shape. */
const DRAFT_WIG_STORE = {
  id: 'store-ajeh',
  name: 'Ajeh Me',
  slug: 'ajeh-me',
  tagline: null,
  logo_url: null,
  theme: { ink: '#000000', cream: '#fcf4f8', accent: '#a04c79', template: 'wig-master' },
  currency: 'NGN',
  whatsapp_number: null,
  status: 'draft',
  tier: 'growth',
};

/** A live preset store: it renders the palette it was designed with. */
const PRESET_STORE = {
  ...DRAFT_WIG_STORE,
  id: 'store-velora',
  name: 'Velora Hair Growth',
  slug: 'velora-hair-growth',
  status: 'live',
  theme: { preset: 'sand-espresso', template: 'wig' },
};

let seen: Array<{ url: string; apiKey: string }> = [];

/**
 * Stubs PostgREST the way the real grants behave: the anon role sees live rows
 * and cannot read `tier`; the service credential sees everything.
 */
function stub(rows: Array<typeof DRAFT_WIG_STORE>) {
  seen = [];
  const fetchStub = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const apiKey = headers.apikey ?? '';
    seen.push({ url, apiKey });
    const service = apiKey === PREVIEW_SECRET;
    if (url.includes('/rest/v1/stores')) {
      // tier is a service-only column; asking for it with the anon key is a 400
      if (url.includes('select=') && /(^|[,(])tier/.test(url) && !service) {
        return new Response(JSON.stringify({ message: 'permission denied for table stores' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        });
      }
      const visible = rows.filter((r) => service || r.status === 'live');
      const body = visible.map((r) => {
        if (service) return r;
        const { tier: _tier, ...rest } = r;
        return rest;
      });
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetchStub);
}

const assets = { fetch: async () => new Response('asset', { status: 200 }) };
const env = { ASSETS: assets, SUPABASE_SERVICE_KEY: PREVIEW_SECRET };
const envNoSecret = { ASSETS: assets };

function sheet(slug: string, query = '', e: { ASSETS: any; SUPABASE_SERVICE_KEY?: string } = env) {
  return wigRoute(
    new Request(`https://anaxx-storefront-preview.pages.dev/tpl/${slug}/__layer/palette.css${query}`),
    new URL(`https://anaxx-storefront-preview.pages.dev/tpl/${slug}/__layer/palette.css${query}`),
    e
  );
}

const storeQueries = () => seen.filter((s) => s.url.includes('/rest/v1/stores'));

beforeEach(() => vi.unstubAllGlobals());
afterEach(() => vi.unstubAllGlobals());

describe('the palette sheet resolves its store exactly like the page', () => {
  it('serves a draft store own palette on ?preview=1, with the service credential', async () => {
    stub([DRAFT_WIG_STORE]);
    const res = await sheet('ajeh-me', '?preview=1');
    expect(res).not.toBeNull();
    expect(res!.status).toBe(200);
    expect(res!.headers.get('content-type')).toContain('text/css');
    expect(res!.headers.get('x-anaxx-layer')).toBe('wig-palette');
    expect(res!.headers.get('x-anaxx-store')).toBe('ajeh-me');

    const css = await res!.text();
    expect(css).toContain('--champagne: #a04c79;');
    expect(css).toContain('--espresso: #000000;');
    expect(css).toContain('--ivory: #fcf4f8;');

    // the row really was read with the service credential, not the anon key
    expect(storeQueries().some((q) => q.apiKey === PREVIEW_SECRET)).toBe(true);
  });

  it('still refuses that draft store without the preview flag', async () => {
    stub([DRAFT_WIG_STORE]);
    const res = await sheet('ajeh-me');
    expect(res!.status).toBe(404);
    expect(await res!.text()).toBe('No such store.');
  });

  it('fails closed on a deployment with no service credential', async () => {
    stub([DRAFT_WIG_STORE]);
    const res = await sheet('ajeh-me', '?preview=1', envNoSecret);
    expect(res!.status).toBe(404);
    expect(await res!.text()).toBe('No such store.');
  });

  it('answers a preset store with its own palette instead of leaving it unanswered', async () => {
    stub([PRESET_STORE]);
    const res = await sheet('velora-hair-growth');
    expect(res!.status).toBe(200);
    const css = await res!.text();
    expect(css).toContain('--champagne:');
    expect(css).toContain('--espresso:');
  });

  it('keeps the deliberate 404 for a store that is not on the template at all', async () => {
    stub([{ ...PRESET_STORE, theme: null }]);
    const res = await sheet('velora-hair-growth', '?preview=1');
    expect(res!.status).toBe(404);
    expect(await res!.text()).toBe('Store is not on the wig growth template.');
  });
});
