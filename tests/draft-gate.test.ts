import { describe, expect, it } from 'vitest';
import { storeGate } from '../src/lib/gate';
import { restGet } from '../src/lib/api';

const DEPLOYED = 'https://anaxx-storefront-preview.pages.dev';
const TEST_SLUG = process.env.ANAX_TEST_SLUG || 'priscofresh-test-2026-12';

describe('storeGate: the only public state is live', () => {
  it('lets live through with and without preview', () => {
    expect(storeGate('live', false).allow).toBe(true);
    expect(storeGate('live', true).allow).toBe(true);
  });

  it('refuses draft on the public path', () => {
    expect(storeGate('draft', false).allow).toBe(false);
    expect(storeGate('Draft ', false).allow).toBe(false);
  });

  it('refuses archived and unknown status strings on the public path', () => {
    expect(storeGate('archived', false).allow).toBe(false);
    expect(storeGate('published', false).allow).toBe(false);
    expect(storeGate('', false).allow).toBe(false);
  });

  it('fails closed when the row arrives without a status, even in preview', () => {
    for (const missing of [null, undefined, '', '   ']) {
      expect(storeGate(missing, false).allow).toBe(false);
      expect(storeGate(missing, true).allow).toBe(false);
      expect(storeGate(missing, true).reason).toBe('unknown-status');
    }
  });

  it('opens a draft only with the explicit preview parameter', () => {
    expect(storeGate('draft', true).allow).toBe(true);
    expect(storeGate('archived', true).allow).toBe(true);
  });
});

describe('anon cannot reach a draft store or its products', () => {
  it('the draft row is absent from public.stores', async () => {
    const { data } = await restGet<unknown[]>(`stores?select=slug,status&slug=eq.${TEST_SLUG}`);
    expect(data).toEqual([]);
  });

  it('the draft row is absent from stores_public as well', async () => {
    const { data } = await restGet<unknown[]>(`stores_public?select=slug,status&slug=eq.${TEST_SLUG}`);
    expect(data).toEqual([]);
  });

  it('no product can be pulled through the draft slug', async () => {
    const { data } = await restGet<unknown[]>(
      `store_products?select=name,store_id,stores!inner(slug,status)&stores.slug=eq.${TEST_SLUG}`
    );
    expect(data).toEqual([]);
  });

  it('an unfiltered product read returns only live stores', async () => {
    const { data } = await restGet<Array<{ stores: { status: string } }>>(
      'store_products?select=name,stores!inner(slug,status)&limit=200'
    );
    expect(data.length).toBeGreaterThan(0);
    expect(data.every((row) => row.stores.status === 'live')).toBe(true);
  });

  it('the live demo stores are still readable', async () => {
    const { data } = await restGet<Array<{ slug: string }>>(
      'stores?select=slug&slug=in.(me-big-men,neria-skin,velora-hair-growth)'
    );
    expect(data.map((r) => r.slug).sort()).toEqual(['me-big-men', 'neria-skin', 'velora-hair-growth']);
  });
});

describe('deployed runtime refuses the draft on every public path', () => {
  const badPaths = [
    `/s/${TEST_SLUG}`,
    `/s/${TEST_SLUG}?preview=0`,
    `/s/${TEST_SLUG}?store=${TEST_SLUG}`,
  ];

  for (const path of badPaths) {
    it(`${path} is refused and carries no catalogue`, async () => {
      const res = await fetch(`${DEPLOYED}${path}`, { headers: { 'cache-control': 'no-cache' } });
      expect([403, 404]).toContain(res.status);
      const body = await res.text();
      // the 404 echoes the requested path, which is fine; it must not echo the
      // store's own name, its catalogue or any product text.
      expect(body).not.toContain('Contact for price');
      expect(body).not.toContain('PriscoFresh Skincare');
      // CSS class names appear inside the inlined stylesheet on every page, so
      // assert on real catalogue leakage instead: money, order links, product copy.
      expect(body).not.toContain('₦');
      expect(body).not.toContain('wa.me/');
      expect(body).not.toContain('Order on WhatsApp');
      expect(body).not.toContain('skin concern');
    });
  }

  it('a live store still renders 200', async () => {
    const res = await fetch(`${DEPLOYED}/s/velora-hair-growth`);
    expect(res.status).toBe(200);
    /* velora-hair-growth is a wig-growth tenant: since the file-for-file port
       merged, it renders the template's own shell, not the runtime card
       markup. The template shell marks itself in the response. */
    const text = await res.text();
    expect(text).toContain('id="root"');
    expect(text).not.toContain('card__now');
  });
});
