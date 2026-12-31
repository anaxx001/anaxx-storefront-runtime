/**
 * The SKINCARE GROWTH master template, proven through the Worker's own routing.
 *
 * Four things this file holds:
 *   1. recognition - the skin marker AND growth tier, nothing else, and the wig
 *      markers never claim a skincare store,
 *   2. the port    - the copied tree is byte identical to the approved build
 *      (sha256 of every file), the router basename has exactly one literal, and
 *      the bundle it serves carries none of the sample tenant's brand strings,
 *   3. per store   - identity, palette, copy and the bag key come from the
 *      store's own row or theme, and never leak from one store to another,
 *   4. the mount   - /tpl-skin/<slug>/ serves the template's files, its bridge
 *      answers the two PostgREST reads the bundle makes, a draft store is gated
 *      behind ?preview=1 with the service credential, and the page carries the
 *      render header and the store's title.
 */

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/server/worker';
import { isSkinGrowth } from '../src/lib/theme';
import {
  applySkinBasename,
  applySkinBundle,
  applySkinFacts,
  isSkinGrowthTenant,
  skinCartKey,
  skinGrowthPageResponse,
  skinMountFor,
  skinPublicPathFor,
} from '../src/wig/skin';
import { skinCopyReplacements, suppliedCopy } from '../src/wig/skin-copy';
import { TEMPLATE_PALETTE, skinPalette } from '../src/wig/skin-palette';

const SLUG = 'neria-skin';
const OTHER_SLUG = 'other-skin';
const MOUNT = skinMountFor(SLUG);
const SECRET = 'service-key-for-tests';

/** The live store's own theme, as stored in the database (template key names). */
const LIVE_THEME_OBJECT = {
  forest: '#193D32',
  forestDeep: '#102B23',
  ivory: '#F8F6F0',
  beige: '#EAE5D9',
  sage: '#B8C4B1',
  champagne: '#C5AD7A',
};
const LIVE_THEME = JSON.stringify(LIVE_THEME_OBJECT);

const STORE = {
  id: 'store-neria',
  name: 'Neria Skin',
  slug: SLUG,
  tagline: 'Clean skincare, made in Lagos',
  logo_url: null,
  theme: JSON.stringify({ ...LIVE_THEME_OBJECT, template: 'skin-growth' }),
  currency: 'NGN',
  whatsapp_number: '2347036637197',
  status: 'live',
  tier: 'growth',
};

const OTHER = {
  ...STORE,
  id: 'store-other',
  name: 'Other Skin',
  slug: OTHER_SLUG,
  whatsapp_number: '2348099999999',
  theme: JSON.stringify({ template: 'skin-growth', forest: '#111111', ivory: '#FAFAFA', champagne: '#D4AF37' }),
};

const PRODUCT = {
  id: 'p1',
  store_id: 'store-neria',
  name: 'Quiet Cleanser',
  description: 'A gentle daily cleanser.',
  price: 2400000,
  price_was: null,
  currency: 'NGN',
  category: 'Cleansers',
  image_url: `/tpl-skin/${SLUG}/images/p-cleanser.jpg`,
  images: [`/tpl-skin/${SLUG}/images/p-cleanser.jpg`],
  stock_status: 'in_stock',
  is_visible: true,
  sort_order: 1,
};

let rows: Array<Record<string, unknown>> = [STORE];

function stubData() {
  rows = [STORE];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/rest/v1/stores')) {
        const wanted = new URL(url).searchParams.get('slug') ?? '';
        const slug = wanted.startsWith('eq.') ? wanted.slice(3) : '';
        const match = rows.filter((r) => !slug || r.slug === slug);
        return new Response(JSON.stringify(match), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url.includes('/rest/v1/store_products')) {
        return new Response(JSON.stringify([PRODUCT]), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
    })
  );
}

const DIST = path.join(process.cwd(), 'public');
const BUNDLE = readdirSync(path.join(DIST, 'skin-growth', 'assets')).find((f) => /^index-.*\.js$/.test(f))!;
const SHEET = readdirSync(path.join(DIST, 'skin-growth', 'assets')).find((f) => /^index-.*\.css$/.test(f))!;

/** Serve the real copied tree, so a 200 here is a file that really ships. */
const ASSETS = {
  fetch: async (req: Request) => {
    const p = new URL(req.url).pathname;
    const file = path.join(DIST, p.replace(/^\//, ''));
    if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) {
      return new Response('not found', { status: 404 });
    }
    const type = file.endsWith('.js')
      ? 'text/javascript; charset=utf-8'
      : file.endsWith('.css')
        ? 'text/css; charset=utf-8'
        : file.endsWith('.html')
          ? 'text/html; charset=utf-8'
          : file.endsWith('.woff2')
            ? 'font/woff2'
            : 'application/octet-stream';
    return new Response(readFileSync(file), { status: 200, headers: { 'content-type': type } });
  },
};

const env = { ASSETS, SUPABASE_SERVICE_KEY: SECRET } as any;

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

/* ------------------------------------------------------------- recognition */

describe('skin marker and tier gating', () => {
  it('recognises template:"skin-growth" and nothing that belongs to the wig templates', () => {
    expect(isSkinGrowth(JSON.stringify({ template: 'skin-growth' }))).toBe(true);
    expect(isSkinGrowth(JSON.stringify({ template: 'Skin-Growth' }))).toBe(true);
    expect(isSkinGrowth(JSON.stringify({ template: 'skingrowth' }))).toBe(true);
    expect(isSkinGrowth(JSON.stringify({ vertical: 'skin-growth' }))).toBe(true);
    for (const marker of ['wig', 'wig-master', 'wig-starter', 'starter', 'growth', '', 'skin', 'skin-starter']) {
      expect(isSkinGrowth(JSON.stringify({ template: marker })), marker).toBe(false);
    }
  });

  it('requires growth tier as well as the marker', () => {
    expect(isSkinGrowthTenant(STORE as any)).toBe(true);
    expect(isSkinGrowthTenant({ ...STORE, tier: 'starter' } as any)).toBe(false);
    // an unrecognised tier falls to the runtime's own default, which is growth
    expect(isSkinGrowthTenant({ ...STORE, tier: 'free' } as any)).toBe(true);
    expect(isSkinGrowthTenant({ ...STORE, theme: JSON.stringify({ template: 'wig-master' }) } as any)).toBe(false);
  });

  it('reports the wig marker on a growth-tier store as not on this template', async () => {
    rows = [{ ...STORE, theme: JSON.stringify({ template: 'wig-master' }) }];
    const res = await get(`${MOUNT}/index.html`);
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('skincare growth template');
  });

  it('refuses a skincare store at starter tier', async () => {
    rows = [{ ...STORE, tier: 'starter' }];
    expect((await get(`${MOUNT}/index.html`)).status).toBe(404);
  });
});

/* --------------------------------------------------------------- the port */

function walk(dir: string, base = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...walk(path.join(dir, entry.name), rel));
    else out.push(rel);
  }
  return out;
}

function sha(file: string): string {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

const TEMPLATE_DIST = path.join(process.cwd(), 'dist', 'skin-growth');

describe('the port is file for file', () => {
  it('ships every file the approved build ships, byte identical', () => {
    const tree = path.join(DIST, 'skin-growth');
    const shipped = walk(tree).sort();
    expect(shipped.length).toBeGreaterThan(80);
    if (!existsSync(TEMPLATE_DIST)) throw new Error(`the reference build is missing: ${TEMPLATE_DIST}`);
    const approved = walk(TEMPLATE_DIST).sort();
    expect(shipped).toEqual(approved);
    for (const rel of approved) {
      expect(sha(path.join(tree, rel)), rel).toBe(sha(path.join(TEMPLATE_DIST, rel)));
    }
  });

  it('has exactly one router basename literal, and the swap lands on it', () => {
    const text = readFileSync(path.join(DIST, 'skin-growth', 'assets', BUNDLE), 'utf8');
    expect(text.split('basename:t="/"').length - 1).toBe(1);
    const out = applySkinBasename(text, skinPublicPathFor(SLUG));
    expect(out).toContain(`basename:t=${JSON.stringify(skinPublicPathFor(SLUG))}`);
    expect(out).not.toContain('basename:t="/"');
  });

  it('carries none of the sample brand or the sample tenant in the bundle it serves', async () => {
    const res = await get(`${MOUNT}/assets/${BUNDLE}`);
    expect(res.status).toBe(200);
    const text = await res.text();
    for (const needle of [
      'AUREUM',
      'Aureum',
      'aureum-skin-demo',
      'aureum-skin.example.com',
      '2348000000000',
      'YOUR-PROJECT',
      'YOUR_PUBLISHABLE_KEY',
      'hello@aureum',
      'Lagos, Nigeria',
      'The Aureum Ritual',
      'Néria',
      'Premium contemporary skincare',
      'Radiant · Healthy · Confident',
      'Premium Skincare for\nYour Natural Glow',
    ]) {
      expect(text.includes(needle), needle).toBe(false);
    }
    expect(text).toContain('The Neria Skin philosophy');
    expect(text).toContain('Everyday skincare, thoughtfully chosen');
    expect(text).toContain('Skincare for\nyour everyday routine');
    // The complete media wrapper is conditional; image-less categories retain
    // their label in a normal-flow text-only wrapper.
    expect(text).toContain('e.image&&e.image.trim()?l.jsxs("div",{className:"category-card__media"');
    expect(text).toContain('category-card__label-wrap--text-only');
    expect(text).not.toContain('e.image?l.jsx("img"');

    // The false branch must be a standalone label wrapper, not a media wrapper
    // with its image hidden. This guards the exact regression seen in QA.
    const conditionalAt = text.indexOf('e.image&&e.image.trim()?');
    const textOnlyAt = text.indexOf('category-card__label-wrap--text-only', conditionalAt);
    const fallbackStart = text.lastIndexOf(':', textOnlyAt);
    const fallbackEnd = text.indexOf('},e.slug)', textOnlyAt);
    expect(conditionalAt).toBeGreaterThanOrEqual(0);
    expect(textOnlyAt).toBeGreaterThan(conditionalAt);
    expect(fallbackStart).toBeGreaterThan(conditionalAt);
    expect(fallbackEnd).toBeGreaterThan(fallbackStart);
    expect(text.slice(fallbackStart, fallbackEnd)).not.toContain('category-card__media');
  });
});

/* ------------------------------------------------------------ per store */

describe('palette comes from the store, not the sample', () => {
  it('uses the store tone as the deepest ink and its own accent', () => {
    const p = skinPalette(LIVE_THEME);
    expect(p.forest).toBe('#193D32');
    expect(p.forestDeep).toBe('#102B23');
    expect(p.ivory).toBe('#F8F6F0');
    expect(p.champagne).toBe('#C5AD7A');
    expect(p.beige).toBe('#EAE5D9');
    expect(p.sage).toBe('#B8C4B1');
    for (const [key, value] of Object.entries(p)) {
      expect(/^#[0-9A-F]{6}$/i.test(value), `${key}=${value}`).toBe(true);
    }
  });

  it('derives the tokens the store did not supply, and never the template colour', () => {
    const p = skinPalette(JSON.stringify({ forest: '#000000', ivory: '#FFFFFF' }));
    expect(p.forest).toBe('#000000');
    expect(p.ivory).toBe('#FFFFFF');
    expect(p.forestSoft.toLowerCase()).not.toBe(TEMPLATE_PALETTE.forestSoft.toLowerCase());
    expect(p.beige.toLowerCase()).not.toBe(TEMPLATE_PALETTE.beige.toLowerCase());
    expect(p.champagne.toLowerCase()).not.toBe(TEMPLATE_PALETTE.champagne.toLowerCase());
  });

  it('serves the store palette in the bundle, and a second store gets a different one', async () => {
    const first = await (await get(`${MOUNT}/assets/${BUNDLE}`)).text();
    expect(first).toContain('forest:"#193D32"');
    expect(first).toContain('champagne:"#C5AD7A"');
    expect(first).not.toContain('forest:"#3A241B"');

    rows = [OTHER];
    const second = await (await get(`${MOUNT.replace(SLUG, OTHER_SLUG)}/assets/${BUNDLE}`)).text();
    expect(second).toContain('forest:"#111111"');
    expect(second).toContain('champagne:"#D4AF37"');
    expect(second).not.toContain('forest:"#193D32"');
  });

  it('applies a store palette to the tokens in one pass', () => {
    const out = applySkinBundle(
      'palette:{forest:"#3A241B",champagne:"#C49A6C"},',
      { ...STORE, theme: LIVE_THEME } as any,
      'https://x/tpl-skin/neria-skin/__db'
    );
    expect(out).toContain('forest:"#193D32"');
    expect(out).toContain('champagne:"#C5AD7A"');
  });
});

describe('blank size label', () => {
  it('never renders a bare "Size:" label on a product with no sizes', () => {
    const source = readFileSync(path.join(DIST, 'skin-growth', 'assets', BUNDLE), 'utf8');
    expect(source).toContain('children:["Size: "');
    const rendered = applySkinBundle(source, STORE as any, 'https://x/tpl-skin/neria-skin/__db');
    expect(rendered).not.toContain('children:["Size: "');
    expect(rendered).toMatch(/\.Size\|\|\w+\.size\?`Size: /);
    // the original push is still the tail of the guarded one, so match on the
    // absence of an UNGUARDED push rather than the raw substring.
    expect(rendered).not.toMatch(/(?<!&&)r\.push\(`   Size: /);
    expect(rendered).toContain('a.size&&r.push(`   Size: ');
  });
});

describe('skincare growth whatsapp checkout gate', () => {
  // Same contract as the starter: the bundle's guard decides whether the
  // checkout button appears, and the per-store rewrite must leave it able to
  // answer "yes" for a real number.
  function gateFor(bundle: string): (digits: string) => boolean {
    const match = bundle.match(
      /function [A-Za-z_$][\w$]*\(\)\{const \w+=[A-Za-z_$][\w$]*\.whatsappNumber\.replace\(\/\[\^0-9\]\/g,""\);return([^}]+)\}/,
    );
    if (!match) throw new Error('the bundle no longer carries the whatsapp configured gate');
    return new Function('e', `return ${match[1]}`) as (digits: string) => boolean;
  }

  it('reports a real number as configured and an absent one as unconfigured', () => {
    const source = readFileSync(path.join(DIST, 'skin-growth', 'assets', BUNDLE), 'utf8');
    const rendered = applySkinBundle(source, STORE as any, 'https://x/tpl-skin/neria-skin/__db');
    const gate = gateFor(rendered);
    expect(gate('2347036637197')).toBe(true);
    expect(gate('2348012345678')).toBe(true);
    expect(gate('')).toBe(false);
    expect(rendered).not.toContain('2348000000000');
  });

  it('keeps the gate honest when the store has no number at all', () => {
    const source = readFileSync(path.join(DIST, 'skin-growth', 'assets', BUNDLE), 'utf8');
    const rendered = applySkinBundle(
      source,
      { ...STORE, whatsapp_number: '' } as any,
      'https://x/tpl-skin/neria-skin/__db',
    );
    expect(gateFor(rendered)('')).toBe(false);
    expect(rendered).not.toContain('2348000000000');
  });
});

describe('skincare growth hero photography', () => {
  it('keeps product photography separate from the independently configured hero', () => {
    const source = 'hero:"hero.jpg",products:[]';
    const theme = JSON.stringify({ template: 'skin-growth' });
    const rendered = applySkinBundle(source, { ...STORE, theme } as any, 'https://runtime.example', { products: 1, heroImage: PRODUCT.image_url, categories: [] });
    expect(rendered).toContain('hero:"hero.jpg"');
    expect(rendered).not.toContain(PRODUCT.image_url);
  });
});

describe('copy is per store', () => {
  it('swaps the sample marketing lines for the store\'s own', () => {
    const theme = JSON.stringify({
      template: 'skin-growth',
      copy_heroHeadline: 'Skin that feels like you',
      copy_announcement: 'Free delivery in Lagos this week',
      copy_floatingLabel: 'The Neria Ritual',
    });
    const map = skinCopyReplacements(theme);
    expect(map.some((m) => m.value === 'Skin that feels like you')).toBe(true);
    expect(map.some((m) => m.value === 'The Neria Ritual')).toBe(true);

    const out = applySkinBundle(
      'a={message:"Complimentary delivery on orders over \u20a650,000 \u2014 this week only."},ye={eyebrow:"Radiant \u00b7 Healthy \u00b7 Confident",headline:`Premium Skincare for\nYour Natural Glow`},floating:{label:"The Aureum Ritual"},',
      { ...STORE, theme } as any,
      'https://x/tpl-skin/neria-skin/__db'
    );
    expect(out).toContain('Free delivery in Lagos this week');
    expect(out).toContain('Skin that feels like you');
    expect(out).toContain('The Neria Ritual');
    // Uncustomized hero copy must use neutral defaults, never sample-brand copy.
    expect(out).toContain('Everyday skincare, thoughtfully chosen');
    expect(out).not.toContain('Skincare for\nyour everyday routine');
    const neutral = applySkinBundle(
      'ye={eyebrow:"Radiant \u00b7 Healthy \u00b7 Confident",headline:`Premium Skincare for\nYour Natural Glow`},',
      { ...STORE, theme: JSON.stringify({ template: 'skin-growth' }) } as any,
      'https://x/tpl-skin/neria-skin/__db'
    );
    expect(neutral).toContain('Everyday skincare, thoughtfully chosen');
    expect(neutral).toContain('Skincare for\nyour everyday routine');
    expect(out).not.toContain('Radiant \u00b7 Healthy \u00b7 Confident');
    expect(out).not.toContain('Premium Skincare for\nYour Natural Glow');
  });

  it('applies the full growth brand story, CTA and newsletter copy', () => {
    const theme = JSON.stringify({
      template: 'skin-growth',
      copy_storyParagraph1: 'Our story begins with careful choices.',
      copy_storyParagraph2: 'Every product has a reason to be here.',
      copy_heroPrimaryCta: 'Shop the edit',
      copy_heroSecondaryCta: 'Find your routine',
      copy_storyCta: 'Meet the brand',
      copy_promoCta: 'Explore the offer',
      copy_newsletterEyebrow: 'Notes from Naya',
      copy_newsletterSuccessNote: 'Your email app is ready.',
      copy_newsletterPrivacyNote: 'Your details stay private.',
      longDescription: 'Naya Skin is a thoughtful skincare house.',
    });
    const source = readFileSync(path.join(DIST, 'skin-growth', 'assets', BUNDLE), 'utf8');
    const rendered = applySkinBundle(source, { ...STORE, theme } as any, 'https://runtime.example');
    expect(rendered).toContain('Our story begins with careful choices.');
    expect(rendered).toContain('Every product has a reason to be here.');
    expect(rendered).toContain('Shop the edit');
    expect(rendered).toContain('Find your routine');
    expect(rendered).toContain('Meet the brand');
    expect(rendered).toContain('Explore the offer');
    expect(rendered).toContain('Notes from Naya');
    expect(rendered).toContain('Your email app is ready.');
    expect(rendered).toContain('Your details stay private.');
    expect(rendered).toContain('longDescription:"Naya Skin is a thoughtful skincare house."');
  });

  it('honours an explicitly cleared skincare copy field', () => {
    const replacements = skinCopyReplacements(JSON.stringify({ copy: JSON.stringify({ heroHeadline: '' }) }));
    const headline = replacements.find((entry) => entry.sample.startsWith('Premium Skincare for'));
    expect(headline?.value).toBe('');
  });

  it('reads the nested copy object the admin writes', () => {
    const theme = JSON.stringify({ template: 'skin-growth', copy: '{"heroEyebrow":"Glow, quietly"}' });
    expect(suppliedCopy(theme).heroEyebrow).toBe('Glow, quietly');
    expect(skinCopyReplacements(theme).some((m) => m.value === 'Glow, quietly')).toBe(true);
  });

  it('ships the neutral fallback for the delivery claim, and drops the sample\'s other details', async () => {
    const text = await (await get(`${MOUNT}/assets/${BUNDLE}`)).text();
    expect(text).not.toContain('\u20a650,000');
    expect(text).toContain('Order support is available on WhatsApp during business hours.');
    // the sample's own contact details are gone rather than inherited
    expect(text).toContain('email:""');
    expect(text).toContain('address:""');
    expect(text).toContain('hours:""');
    // the template's own generic line stays, because it is the store's if unsupplied
    expect(text).toContain('Our Philosophy');
  });

  it('names the store, not the sample, in the copy it serves', async () => {
    const text = await (await get(`${MOUNT}/assets/${BUNDLE}`)).text();
    expect(text).toContain('Neria Skin');
    expect(text).not.toMatch(/AUREUM/);
    expect(text).toContain('The Neria Skin Ritual');
  });

  it('points canonical links at the store\'s own public page', async () => {
    const text = await (await get(`${MOUNT}/assets/${BUNDLE}`)).text();
    expect(text).toContain(skinPublicPathFor(SLUG));
    expect(text).not.toContain('aureum-skin.example.com');
  });
});

/* ---------------------------------------------------------------- the bag */

describe('the bag key belongs to one store', () => {
  it('is derived from the slug the way the template derives it', () => {
    expect(skinCartKey(SLUG)).toBe(`${SLUG}_cart_v1`);
    expect(skinCartKey(SLUG)).not.toBe(skinCartKey(OTHER_SLUG));
  });

  it('ships the store\'s own slug into that derivation, and a second store gets another', async () => {
    const first = await (await get(`${MOUNT}/assets/${BUNDLE}`)).text();
    expect(first).toContain('_cart_v1');
    expect(first).toContain(`slug:"${SLUG}"`);
    expect(first).not.toContain(`slug:"${OTHER_SLUG}"`);

    rows = [OTHER];
    const second = await (await get(`${MOUNT.replace(SLUG, OTHER_SLUG)}/assets/${BUNDLE}`)).text();
    expect(second).toContain(`slug:"${OTHER_SLUG}"`);
    expect(second).not.toContain(`slug:"${SLUG}"`);
  });
});

/* ------------------------------------------------------------ the mount */

describe('the /tpl-skin mount', () => {
  it('serves the template\'s own files and the additive layer', async () => {
    const cases: Array<[string, string]> = [
      [`${MOUNT}/index.html`, 'text/html'],
      [`${MOUNT}/assets/${BUNDLE}`, 'text/javascript'],
      [`${MOUNT}/assets/${SHEET}`, 'text/css'],
      [`${MOUNT}/__layer/skin.css`, 'text/css'],
    ];
    for (const [p, type] of cases) {
      const res = await get(p);
      expect(res.status, `${p} -> ${res.status}`).toBe(200);
      expect(res.headers.get('content-type') ?? '', p).toContain(type);
      if (p.includes('/assets/') || p.includes('/__layer/')) {
        expect(res.headers.get('cache-control'), p).toBe('no-store');
      }
    }
  });

  it('serves valid CSS for image-less category cards', async () => {
    const res = await get(`${MOUNT}/__layer/skin.css`);
    expect(res.status).toBe(200);
    const css = await res.text();
    expect(css).toContain('.category-card__img[src=""]');
    expect(css).toContain('display: none');
    expect(css).not.toMatch(/^\s*\/\//m);
  });
  it('answers the two PostgREST reads its bundle makes, for this store only', async () => {
    const stores = await get(`${MOUNT}/__db/rest/v1/stores?slug=eq.${SLUG}`);
    expect(stores.status).toBe(200);
    const [row] = (await stores.json()) as Array<Record<string, unknown>>;
    expect(row.slug).toBe(SLUG);
    expect(row.name).toBe('Neria Skin');

    const cross = await get(`${MOUNT}/__db/rest/v1/stores?slug=eq.${OTHER_SLUG}`);
    expect(cross.status).toBe(404);

    const products = await get(`${MOUNT}/__db/rest/v1/store_products?order=sort_order.asc`);
    expect(products.status).toBe(200);
    const list = (await products.json()) as Array<Record<string, unknown>>;
    expect(list[0].name).toBe('Quiet Cleanser');
  });

  it('gates a draft store behind ?preview=1 and the service credential', async () => {
    rows = [{ ...STORE, status: 'draft' }];
    expect((await get(`${MOUNT}/assets/${BUNDLE}`)).status).toBe(404);
    expect((await get(`${MOUNT}/p/assets/${BUNDLE}`)).status).toBe(200);
    expect((await get(`${MOUNT}/assets/${BUNDLE}?preview=1`)).status).toBe(200);
    const bridged = await get(`${MOUNT}/__db/preview/rest/v1/stores?slug=eq.${SLUG}`);
    expect(bridged.status).toBe(200);
  });

  it('repoints the product media it bridges at the mount in use', async () => {
    rows = [{ ...STORE, status: 'draft' }];
    const res = await get(`${MOUNT}/__db/preview/rest/v1/store_products`);
    const list = (await res.json()) as Array<Record<string, unknown>>;
    expect(((list[0].images as string[])[0] ?? '').startsWith(`${MOUNT}/p/`)).toBe(true);
  });

  it('leaves every other path to the rest of the runtime', async () => {
    // the wig mounts answer their own namespaces, and this layer never claims them
    for (const p of ['/tpl/neria-skin/index.html', '/tpl-starter/neria-skin/index.html']) {
      const res = await get(p);
      expect(res.headers.get('x-anaxx-render') ?? '', p).not.toBe('skin-growth-template');
    }
    // the mount needs a file under it; the bare mount is not a page
    expect((await get(MOUNT)).status).not.toBe(200);
  });
});

/* ---------------------------------------------------------- the public page */

describe('the store page', () => {
  it('serves the template shell with the store\'s title and the render header', async () => {
    const res = await skinGrowthPageResponse(env, STORE as any, 'https://anaxx-storefront-preview.pages.dev');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-anaxx-render')).toBe('skin-growth-template');
    expect(res.headers.get('x-anaxx-store')).toBe(SLUG);
    const html = await res.text();
    expect(html).toContain('<title>Neria Skin</title>');
    // the sample tenant's domain never becomes this store's canonical URL
    expect(html).not.toContain('aureum-skin.example.com');
    expect(html).toContain('canonical" href="https://anaxx-storefront-preview.pages.dev/s/neria-skin/"');
    expect(html).not.toMatch(/AUREUM/);
    expect(html).toContain(`${MOUNT}/__layer/skin.css`);
    expect(html).toContain(`${MOUNT}/assets/`);
  }, 20000);

  it('reaches the template through /s/<slug> for a live skincare store', async () => {
    const res = await get(`/s/${SLUG}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-anaxx-render')).toBe('skin-growth-template');
  });

  it('keeps the runtime renderer for a store without the skin marker', async () => {
    // a cold slug: the runtime caches public store rows for 30s per isolate
    rows = [{ ...STORE, slug: 'plain-skin', theme: LIVE_THEME }];
    const res = await get('/s/plain-skin');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-anaxx-render')).not.toBe('skin-growth-template');
  });
});


describe('skincare growth mobile chrome', () => {
  it('uses clip rather than hidden so sticky and fixed chrome stay viewport-bound', async () => {
    const res = await get(`${MOUNT}/__layer/skin.css`);
    expect(res.status).toBe(200);
    const css = await res.text();
    expect(css).toContain('overflow-x: clip !important');
  });
});


describe('blank first-run skincare customer copy', () => {
  it('removes setup placeholders while retaining the functional storefront', () => {
    const theme = JSON.stringify({ template: 'skin-growth', blankCopy: true });
    const setupNote = 'l.jsxs("p",{className:"form-hint",style:{marginTop:"16px",color:"var(--forest-soft)"},children:[l.jsx("strong",{children:"Note:"})," The WhatsApp number is currently set to a placeholder (",O.phoneDisplay,"). Update it in ",l.jsx("code",{children:"src/config/store-config.ts"})," before going live."]})';
    const source = [
      'Full ingredient information for this product is supplied by the vendor and will be published here once approved.',
      'Delivery: To be confirmed',
      'Total: To be confirmed (including delivery)',
      setupNote,
    ].join(' ');
    const rendered = applySkinBundle(source, { ...STORE, theme } as any, 'https://runtime.example');
    expect(rendered).not.toContain('Full ingredient information');
    expect(rendered).not.toContain('Delivery: To be confirmed');
    expect(rendered).not.toContain('Total: To be confirmed');
    expect(rendered).not.toContain('currently set to a placeholder');
  });
});

describe('blank first-run skincare content', () => {
  it('removes sample growth statistics and category marketing copy', () => {
    const source = 'stats:[{value:"16",label:"Curated essentials"},{value:"8",label:"Skincare categories"},{value:"Everyday",label:"Ritual-focused care"}] Eight considered categories, each curated to help you build a routine that feels personal and effortless.';
    const rendered = applySkinFacts(source, { products: 0, categories: [], blankCopy: true });
    expect(rendered).toContain('stats:[]');
    expect(rendered).not.toContain('Ritual-focused care');
    expect(rendered).not.toContain('Eight considered categories');
  });
});

describe('category photography', () => {
  it('uses a matching store product photo instead of leaving skincare category tiles image-free', () => {
    const source = '$n=[{slug:"cleansers",name:"Cleansers",description:"",image:""}]';
    const rendered = applySkinFacts(source, {
      products: 1,
      categories: [{
        name: 'Cleansers',
        slug: 'cleansers',
        image: 'https://cdn.example.test/cleanser.jpg',
      }],
    });
    expect(rendered).toContain('image:"https://cdn.example.test/cleanser.jpg"');
  });

  it('keeps the image empty when a category has no matching product photo', () => {
    const source = '$n=[{slug:"cleansers",name:"Cleansers",description:"",image:""}]';
    const rendered = applySkinFacts(source, {
      products: 0,
      categories: [{ name: 'Cleansers', slug: 'cleansers' }],
    });
    expect(rendered).toContain('image:""');
  });
});


describe('skincare growth hero photography', () => {
  it('keeps product photography separate when no owner hero image is saved', () => {
    const source = 'hero:"hero.jpg",';
    const rendered = applySkinBundle(source, STORE as any, 'https://runtime.example', {
      products: 1,
      heroImage: 'https://cdn.example.test/neria-product.jpg',
      categories: [],
    });
    expect(rendered).toContain('hero:"hero.jpg",');
    expect(rendered).not.toContain('neria-product.jpg');
  });

  it('uses the owner-selected hero image without promoting product photography', () => {
    const theme = JSON.stringify({ template: 'skin-growth', hero_image_url: 'https://cdn.example.test/owner-hero.jpg' });
    const rendered = applySkinBundle('hero:"hero.jpg",', { ...STORE, theme } as any, 'https://runtime.example', {
      products: 1,
      heroImage: 'https://cdn.example.test/neria-product.jpg',
      categories: [],
    });
    expect(rendered).toContain('hero:"https://cdn.example.test/owner-hero.jpg"');
    expect(rendered).not.toContain('neria-product.jpg');
  });
});
