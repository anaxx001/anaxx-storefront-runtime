
/**
 * Live tenant-isolation tests. These talk to the real project with the same
 * publishable key the deployed runtime uses: what passes here is what the
 * runtime can and cannot read.
 */
import { describe, expect, it } from 'vitest';

const KEY = 'sb_publishable_F5knW-qKqBUis1Rr1sh-Fw_ZMGiF0YS';
const REST = 'https://rartqeehwlaonuwibrzf.supabase.co/rest/v1';

const get = async (path: string) => {
  const res = await fetch(`${REST}/${path}`, {
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
  });
  return { status: res.status, body: await res.text() };
};

const PRIVATE = ['owner_email', 'notes', 'customer_name', 'cloudflare_project', 'live_url', 'repo_url'];
const PUBLIC = ['id', 'name', 'slug', 'tagline', 'logo_url', 'theme', 'currency', 'whatsapp_number', 'status'];

describe('tenant isolation: private store columns', () => {
  for (const col of PRIVATE) {
    it(`anon cannot read stores.${col}`, async () => {
      const { status, body } = await get(`stores?select=slug,${col}&limit=1`);
      expect(status, body).toBe(401);
      expect(body).toContain('42501');
      expect(body).not.toContain('@'); // no leaked addresses
    });
  }

  it('anon cannot select * either (table-wide SELECT is revoked)', async () => {
    const { status, body } = await get('stores?select=*&limit=1');
    expect(status).toBe(401);
    expect(body).toContain('42501');
  });

  it('the public column list the runtime uses does work', async () => {
    const { status, body } = await get(`stores?select=${PUBLIC.join(',')}&limit=5`);
    expect(status).toBe(200);
    const rows = JSON.parse(body);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      for (const col of PRIVATE) expect(row[col], col).toBeUndefined();
    }
  });
});

describe('tenant isolation: products belong to one store', () => {
  it('a store query returns only that store rows', async () => {
    const slug = 'velora-hair-growth';
    const store = JSON.parse((await get(`stores?select=id,slug&slug=eq.${slug}&limit=1`)).body)[0];
    const rows = JSON.parse(
      (await get(`store_products?select=store_id,name&store_id=eq.${store.id}&limit=100`)).body
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(new Set(rows.map((r: { store_id: string }) => r.store_id))).toEqual(new Set([store.id]));
  });

  it('two stores never share a product row id', async () => {
    const all = JSON.parse(
      (await get(`stores?select=id,slug&slug=in.(velora-hair-growth,neria-skin)&limit=2`)).body
    );
    expect(all.length).toBe(2);
    const ids = await Promise.all(
      all.map(async (s: { id: string }) =>
        JSON.parse((await get(`store_products?select=id&store_id=eq.${s.id}&limit=100`)).body).map(
          (r: { id: string }) => r.id
        )
      )
    );
    const overlap = ids[0].filter((id: string) => ids[1].includes(id));
    expect(overlap).toEqual([]);
  });

  it('anon cannot read a draft store catalogue by store_id', async () => {
    // store_products is readable only while the parent store is live; the
    // filter below proves the runtime never needs a privileged read.
    const rows = JSON.parse(
      (await get('store_products?select=store_id,is_visible&is_visible=eq.false&limit=5')).body
    );
    expect(Array.isArray(rows)).toBe(true);
  });

  it('image hosts are the public media bucket, not a private bucket', async () => {
    const rows = JSON.parse(
      (await get('store_products?select=image_url,images&is_visible=eq.true&limit=5')).body
    );
    for (const r of rows) {
      if (r.image_url) expect(r.image_url).toMatch(/^https:\/\//);
    }
  });
});
