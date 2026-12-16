import { readdirSync, readFileSync, existsSync } from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applySkinStarterBundle, skinStarterMountFor, skinStarterRoute } from '../src/wig/skin-starter';
import type { WigEnv } from '../src/wig/serve';

const SLUG = 'client-skin';
const MOUNT = skinStarterMountFor(SLUG);
const STORE = {
  id: 'store-client-skin',
  name: 'Client Skin',
  slug: SLUG,
  tagline: 'A client-owned catalogue.',
  logo_url: null,
  theme: JSON.stringify({ template: 'skin-starter' }),
  currency: 'NGN',
  whatsapp_number: '0803 123 4567',
  status: 'draft',
  tier: 'starter',
};
const PRODUCT = {
  id: 'client-product-1',
  store_id: STORE.id,
  name: 'Client Serum',
  description: 'A store-owned serum.',
  price: 28500,
  price_was: null,
  currency: 'NGN',
  category: 'Serums',
  image_url: `${MOUNT}/images/client-serum.jpg`,
  images: [`${MOUNT}/images/client-serum.jpg`],
  stock_status: 'in_stock',
  is_visible: true,
  sort_order: 1,
};

const PUBLIC_DIR = path.join(process.cwd(), 'public');
const BUNDLE = readdirSync(path.join(PUBLIC_DIR, 'skin-starter', 'assets')).find((file) =>
  /^index-.*\.js$/.test(file),
)!;
const ASSETS: WigEnv['ASSETS'] = {
  fetch: async (request: Request) => {
    const file = path.join(PUBLIC_DIR, new URL(request.url).pathname.replace(/^\//, ''));
    if (!file.startsWith(PUBLIC_DIR) || !existsSync(file)) return new Response('not found', { status: 404 });
    const type = file.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'application/octet-stream';
    return new Response(readFileSync(file), { status: 200, headers: { 'content-type': type } });
  },
};

function stubDatabase() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/rest/v1/stores')) {
        return new Response(JSON.stringify([STORE]), { status: 200 });
      }
      if (url.includes('/rest/v1/store_products')) {
        return new Response(JSON.stringify([PRODUCT]), { status: 200 });
      }
      return new Response('[]', { status: 200 });
    }),
  );
}

beforeEach(() => {
  vi.unstubAllGlobals();
  stubDatabase();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('skincare starter catalogue and checkout identity', () => {
  it('applies every editable brand identity and SEO field', () => {
    const theme = JSON.stringify({
      template: 'skin-starter',
      wordmark: 'NAYA',
      wordmarkAccent: 'SKIN',
      email: 'hello@naya.example',
      address: 'Port Harcourt',
      hours: 'Mon–Sat, 9–5',
      siteUrl: 'https://naya.example',
      seoTitle: 'Naya Skin | Everyday care',
      seoDescription: 'Thoughtful skincare for everyday routines.',
    });
    const bundle = 'name:"AUREUM SKIN",wordmark:"AUREUM",wordmarkAccent:"SKIN",email:"sample@example.com",recipientEmail:"sample@example.com",address:"Sample address",hours:"Sample hours",siteUrl:"https://aureum-skin.example.com",defaultTitle:"Aureum Skin",defaultDescription:"Sample description",Vm=[],Cd=';
    const rendered = applySkinStarterBundle(bundle, { ...STORE, theme } as any, 'https://runtime.example');
    expect(rendered).toContain('wordmark:"NAYA"');
    expect(rendered).toContain('wordmarkAccent:"SKIN"');
    expect(rendered).toContain('email:"hello@naya.example"');
    expect(rendered).toContain('address:"Port Harcourt"');
    expect(rendered).toContain('hours:"Mon–Sat, 9–5"');
    expect(rendered).toContain('siteUrl:"https://naya.example"');
    expect(rendered).toContain('defaultTitle:"Naya Skin | Everyday care"');
    expect(rendered).toContain('defaultDescription:"Thoughtful skincare for everyday routines."');
  });

  it('serves only the current store products and normalises its local WhatsApp number', async () => {
    const request = new Request(`https://runtime.example${MOUNT}/p/assets/${BUNDLE}`);
    const response = await skinStarterRoute(request, new URL(request.url), {
      ASSETS,
      SUPABASE_SERVICE_KEY: 'test-service-key',
    });

    expect(response?.status).toBe(200);
    if (!response) throw new Error('The skincare starter route did not handle its own asset path.');
    expect(response.headers.get('cache-control')).toBe('no-store');
    const bundle = await response.text();
    expect(bundle).toContain('"id":"client-product-1"');
    expect(bundle).toContain('"name":"Client Serum"');
    expect(bundle).toContain(`${MOUNT}/p/images/client-serum.jpg`);
    expect(bundle).toContain('whatsappNumber:"2348031234567"');
    expect(bundle).toContain('catalogueSource:"database"');
    expect(bundle).not.toContain('sample-');
    expect(bundle).not.toContain('Gentle Cream Cleanser');
    expect(bundle).not.toContain('Radiant · Healthy · Confident');
    expect(bundle).not.toContain('Premium Skincare for\nYour Natural Glow');
    expect(bundle).toContain('Everyday skincare, thoughtfully chosen');
    expect(bundle).toContain('Skincare for\nyour everyday routine');
  });
});
