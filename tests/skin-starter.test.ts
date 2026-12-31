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
  it('applies the actual starter template copy fields, brand identity and SEO', () => {
    const theme = JSON.stringify({
      template: 'skin-starter',
      wordmark: 'NAYA',
      wordmarkAccent: 'SKIN',
      email: 'hello@naya.example',
      address: 'Port Harcourt',
      hours: 'Mon–Sat, 9–5',
      siteUrl: 'https://naya.example',
      longDescription: 'Naya Skin is a thoughtful skincare house.',
      seoTitle: 'Naya Skin | Everyday care',
      seoDescription: 'Thoughtful skincare for everyday routines.',
      copy_announcement: 'New arrivals are here.',
      copy_heroEyebrow: 'Care, considered',
      copy_heroHeadline: 'Skincare that feels like you',
      copy_heroSubtext: 'A simple routine, selected with care.',
      copy_heroPrimaryCta: 'Browse the collection',
      copy_benefit1Title: 'Carefully selected',
      copy_benefit1Text: 'Every item is chosen with intention.',
      copy_featuredTitle: 'The daily edit',
      copy_collectionTitle: 'Explore our range',
      copy_bagEmptyText: 'Your bag is waiting for something lovely.',
      copy_bagNote: 'We confirm delivery before you pay.',
      copy_orderNote: 'Orders are confirmed personally on WhatsApp.',
    });
    const source = readFileSync(path.join(PUBLIC_DIR, 'skin-starter', 'assets', BUNDLE), 'utf8');
    const rendered = applySkinStarterBundle(source, { ...STORE, theme } as any, 'https://runtime.example');
    expect(rendered).toContain('message:"New arrivals are here."');
    expect(rendered).toContain('eyebrow:"Care, considered"');
    expect(rendered).toContain('headline:`Skincare that feels like you`');
    expect(rendered).toContain('subtext:"A simple routine, selected with care."');
    expect(rendered).toContain('label:"Browse the collection"');
    expect(rendered).toContain('title:"Carefully selected"');
    expect(rendered).toContain('featuredTitle:"The daily edit"');
    expect(rendered).toContain('title:"Explore our range"');
    expect(rendered).toContain('emptyText:"Your bag is waiting for something lovely."');
    expect(rendered).toContain('note:"We confirm delivery before you pay."');
    expect(rendered).toContain('longDescription:"Naya Skin is a thoughtful skincare house."');
    expect(rendered).toContain('orderNote:"Orders are confirmed personally on WhatsApp."');
    expect(rendered).toContain('wordmark:"NAYA"');
    expect(rendered).toContain('wordmarkAccent:"SKIN"');
    expect(rendered).toContain('email:"hello@naya.example"');
    expect(rendered).toContain('address:"Port Harcourt"');
    expect(rendered).toContain('hours:"Mon–Sat, 9–5"');
    expect(rendered).toContain('siteUrl:"https://naya.example"');
    expect(rendered).toContain('defaultTitle:"Naya Skin | Everyday care"');
    expect(rendered).toContain('defaultDescription:"Thoughtful skincare for everyday routines."');
  });
  it('starts a fresh skincare starter store without sample marketing copy', () => {
    const source = readFileSync(path.join(PUBLIC_DIR, 'skin-starter', 'assets', BUNDLE), 'utf8');
    const theme = JSON.stringify({
      template: 'skin-starter',
      blankCopy: true,
      copy: JSON.stringify({ benefit1Title: 'Chosen with care' }),
    });
    const rendered = applySkinStarterBundle(source, { ...STORE, tagline: null, theme } as any, 'https://runtime.example', []);
    expect(rendered).not.toContain('Radiant · Healthy · Confident');
    expect(rendered).not.toContain('Premium Skincare for');
    expect(rendered).not.toContain('Thoughtfully Curated');
    expect(rendered).not.toContain('Full ingredient information for this product is supplied by the vendor');
    expect(rendered).not.toContain('Delivery: To be confirmed');
    expect(rendered).toContain('title:"Chosen with care"');
    expect(rendered).toContain('label:"Shop now"');
    expect(rendered).toContain('cta:"Order on WhatsApp"');
  });

  it('replaces sample category tiles with this store categories and product photos', () => {
    const source = readFileSync(path.join(PUBLIC_DIR, 'skin-starter', 'assets', BUNDLE), 'utf8');
    const rendered = applySkinStarterBundle(source, STORE as any, 'https://runtime.example', [PRODUCT as any]);
    expect(rendered).toContain(
      `Bm=[{"slug":"serums","name":"Serums","description":"Browse serums.","image":${JSON.stringify(`${MOUNT}/images/client-serum.jpg`)}}]`,
    );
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


describe('skincare starter whatsapp checkout gate', () => {
  // The bundle ships a guard that decides whether the vendor's number is real
  // enough to show the checkout button. It is compiled against the demo
  // sentinel; the per-store rewrite must never swap that comparison, or the
  // gate ends up comparing the real number with itself and is always false.
  function gateFor(bundle: string): (digits: string) => boolean {
    const match = bundle.match(
      /function [A-Za-z_$][\w$]*\(\)\{const \w+=[A-Za-z_$][\w$]*\.whatsappNumber\.replace\(\/\[\^0-9\]\/g,""\);return([^}]+)\}/,
    );
    if (!match) throw new Error('the bundle no longer carries the whatsapp configured gate');
    return new Function('e', `return ${match[1]}`) as (digits: string) => boolean;
  }

  it('reports a real number as configured and an absent one as unconfigured', () => {
    const source = readFileSync(path.join(PUBLIC_DIR, 'skin-starter', 'assets', BUNDLE), 'utf8');
    const rendered = applySkinStarterBundle(source, STORE as any, 'https://runtime.example', [PRODUCT as any]);
    const gate = gateFor(rendered);
    expect(gate('2348031234567')).toBe(true);
    expect(gate('2348012345678')).toBe(true);
    expect(gate('')).toBe(false);
    expect(rendered).not.toContain('2348000000000');
  });

  it('keeps the gate honest when the store has no number at all', () => {
    const source = readFileSync(path.join(PUBLIC_DIR, 'skin-starter', 'assets', BUNDLE), 'utf8');
    const rendered = applySkinStarterBundle(
      source,
      { ...STORE, whatsapp_number: '' } as any,
      'https://runtime.example',
      [PRODUCT as any],
    );
    expect(gateFor(rendered)('')).toBe(false);
    expect(rendered).not.toContain('2348000000000');
  });
});

describe('skincare starter hero photography', () => {
  it('keeps the template hero independent when no owner hero is selected', () => {
    const source = 'hero:"hero.jpg",Bm=[],Wm={},Vm=[],Cd={}';
    const rendered = applySkinStarterBundle(source, STORE as any, 'https://runtime.example', [PRODUCT as any]);
    expect(rendered).toContain('hero:"hero.jpg"');
    expect(rendered).not.toContain(`hero:${JSON.stringify(PRODUCT.image_url)}`);
    expect(rendered).toContain(PRODUCT.image_url);
  });

  it('keeps an owner-selected hero image ahead of the product fallback', () => {
    const source = 'hero:"hero.jpg",Bm=[],Wm={},Vm=[],Cd={}';
    const theme = JSON.stringify({ template: 'skin-starter', hero_image_url: 'https://cdn.example.test/owner-hero.jpg' });
    const rendered = applySkinStarterBundle(source, { ...STORE, theme } as any, 'https://runtime.example', [PRODUCT as any]);
    expect(rendered).toContain('hero:"https://cdn.example.test/owner-hero.jpg"');
    expect(rendered).not.toContain('hero:"hero.jpg"');
  });
});

describe('blank size label', () => {
  const renderStarter = (src: string) => applySkinStarterBundle(src, STORE as any, 'https://runtime.example');
  it('never renders a bare "Size:" label on a product with no sizes', () => {
    const source = readFileSync(path.join(PUBLIC_DIR, 'skin-starter', 'assets', BUNDLE), 'utf8');
    expect(source).toContain('children:["Size: "');
    const rendered = renderStarter(source);
    expect(rendered).not.toContain('children:["Size: "');
    expect(rendered).toMatch(/\.Size\|\|\w+\.size\?`Size: /);

  });
});
