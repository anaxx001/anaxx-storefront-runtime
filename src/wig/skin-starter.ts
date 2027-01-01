/**
 * Serves the approved ANAXX LUXURY SKINCARE STARTER master template, file for
 * file. Sibling of src/wig/skin.ts (growth), same contract, leaner template.
 *
 *   1. the tree is public/skin-starter/, copied from the approved template
 *      build; its bundled sample catalogue is removed at build time,
 *   2. it is a compiled React app whose per-store identity, palette, catalogue
 *      and router basename are rewritten in memory for the selected store,
 *   3. per-store copy comes from the store's own theme (`copy_*` fields, see
 *      src/wig/skin-copy.ts) and the palette from src/wig/skin-palette.ts,
 *   4. ?preview=1 resolves drafts under the service credential, exactly as the
 *      wig layer and the growth layer do.
 *
 * Paths: a store lives at /s/<slug>, so this template mounts at
 * /tpl-skin-starter/<slug> (growth: /tpl-skin/, wig growth: /tpl/, wig starter:
 * /tpl-starter/).
 */

import { fetchStoreBySlug, fetchStoreCategories, fetchStoreProducts } from '../lib/api';
import { storeGate } from '../lib/gate';
import { isSkinStarter, parsePalette, resolveTier } from '../lib/theme';
import { normaliseWhatsAppNumber } from '../lib/whatsapp';
import { gallery, type Product, type Store, type StoreCategory } from '../lib/types';
import { rewriteTreeRefs, storeTitle, type WigEnv } from './serve';
import { applySkinCartKey } from './skin';
import { skinCopyReplacements, SKIN_STARTER_SAMPLES, suppliedCopyFor, isBlankCopyTheme } from './skin-copy';
import { applyDecorativeImages, applyHeroImage, heroDesktopCssFor, SKIN_HERO_CUTOUT_CSS, SKIN_HERO_CARD_CSS } from './hero-image';
import { SKIN_EDITORIAL_CSS } from './skin-editorial';
import { skinPalette, skinPaletteCss } from './skin-palette';
import { applyStoreChrome, isNewWithin, NEW_WINDOW_HOURS, newnessRows } from './store-chrome';

/** Directory inside dist/ holding the copied template build. */
// Products with no sizes configured rendered a bare "Size: " with nothing
// after it, on the product page and (growth) in the WhatsApp order message.
// The label and its trailing separator are now emitted only when there is a
// value, and the whole line is dropped when the product has neither a size nor
// a product type. Identifiers are captured rather than assumed: the template is
// minified, so they differ between packs.
const SIZE_LINE =
  /([A-Za-z_$][\w$]*)\.jsxs\("p",\{className:"product-info__size",children:\["Size: ",([A-Za-z_$][\w$]*)\.Size\|\|([A-Za-z_$][\w$]*)\.size,([A-Za-z_$][\w$]*)\.productType\?`  ·  \$\{\4\.productType\}`:""\]\}\)/g;
function fixBlankSizeLine(bundle: string): string {
  return bundle.replace(SIZE_LINE, (_m, h: string, sku: string, prod: string, type: string) => {
    const size = `${sku}.Size||${prod}.size`;
    return (
      `(${size}||${type}.productType)&&${h}.jsxs("p",{className:"product-info__size",children:[` +
      `${size}?\`Size: \${${size}}\`:"",` +
      `${type}.productType?\`\${${size}?"  ·  ":""}\${${type}.productType}\`:""]})`
    );
  });
}

export const SKIN_STARTER_TREE = 'skin-starter';

const SKIN_STARTER_HEADER_CSS = '\n.header-inner{min-width:0;gap:clamp(10px,2vw,20px)}.brand{align-items:center;min-width:0;max-width:min(58%,330px);white-space:nowrap}.brand__wordmark{min-width:0;overflow:visible;text-overflow:clip;white-space:nowrap;font-size:clamp(.95rem,4.1vw,1.35rem)}.brand__wordmark.ax-wm{max-width:none;flex:none}.brand__tag{flex:none;white-space:nowrap}.main-nav{min-width:0;flex:1 1 auto}.header-actions{display:flex;align-items:center;gap:clamp(6px,1vw,12px);flex:none;margin-left:auto}.hamburger{flex:none}@media(max-width:920px){.header-inner{height:64px;gap:10px}.brand{max-width:min(62%,260px)}.brand__tag{font-size:clamp(.78rem,3vw,1rem)}.header-actions{margin-left:auto}}\n';

const MOUNT_RE = /^\/tpl-skin-starter\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(.+)$/;

export function skinStarterPublicPathFor(slug: string): string {
  return `/s/${slug}`;
}

export function skinStarterMountFor(slug: string): string {
  return `/tpl-skin-starter/${slug}`;
}

/** Marker `skin-starter` AND starter tier. Both, never either. */
export function isSkinStarterTenant(store: Store): boolean {
  if (!isSkinStarter(store.theme)) return false;
  const { tier } = resolveTier({ slug: store.slug, dbTier: store.tier });
  return tier === 'starter';
}

/* ------------------------------------------------------------ substitutions */

function js(v: string | null | undefined): string {
  return JSON.stringify(v == null ? '' : v);
}

function setConfigString(text: string, key: string, value: string): string {
  const re = new RegExp(`(\\b${key}:)("(?:[^"\\\\]|\\\\.)*")`);
  if (!re.test(text)) return text;
  return text.replace(re, `$1${js(value)}`);
}

function setPaletteTokens(text: string, palette: Record<string, string>): string {
  let out = text;
  for (const [key, hex] of Object.entries(palette)) {
    const re = new RegExp(`(\\b${key}:)"#[0-9A-Fa-f]{3,8}"`);
    if (re.test(out)) out = out.replace(re, `$1${js(hex)}`);
  }
  return out;
}

/**
 * The template mounts <BrowserRouter> with no basename, so on /s/<slug> its
 * route table would match nothing. In the compiled bundle that prop is
 * `basename:t="/"` (exactly one occurrence).
 */
export function applySkinStarterBasename(text: string, basename: string): string {
  return text.replace('basename:t="/"', `basename:t=${JSON.stringify(basename)}`);
}

function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function categoryLabel(value: string): string {
  return value.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function starterProducts(products: Product[], mount: string, assetMount: string): Array<Record<string, unknown>> {
  const slugs = new Set<string>();
  const stockLabels: Record<string, string> = {
    in_stock: 'In stock',
    low_stock: 'Low stock',
    out_of_stock: 'Out of stock',
    sold_out: 'Sold out',
    preorder: 'Pre-order',
  };

  return products.map((product, index) => {
    const name = String(product.name || '').trim();
    const baseSlug = slugify(name) || `product-${index + 1}`;
    let slug = baseSlug;
    let suffix = 2;
    while (slugs.has(slug)) slug = `${baseSlug}-${suffix++}`;
    slugs.add(slug);

    const rawCategory = String(product.category || '').trim() || 'Collection';
    const status = String(product.stock_status || 'in_stock').toLowerCase();
    const images = gallery(product).map((image) =>
      image === mount || image.startsWith(`${mount}/`)
        ? assetMount + image.slice(mount.length)
        : image
    );
    const price = Number(product.price);
    const originalPrice = product.price_was == null ? undefined : Number(product.price_was);
    const description = String(product.description || '').trim();
    const sentence = description.match(/^.*?[.!?](?:\s|$)/)?.[0].trim() || description;

    return {
      id: product.id,
      slug,
      name,
      price: Number.isFinite(price) ? price : 0,
      ...(originalPrice != null && Number.isFinite(originalPrice) && originalPrice > price
        ? { originalPrice }
        : {}),
      currency: product.currency || 'NGN',
      category: slugify(rawCategory) || 'collection',
      categoryLabel: categoryLabel(rawCategory),
      tagline: sentence,
      description,
      size: '',
      images,
      productType: categoryLabel(rawCategory),
      keyIngredients: [],
      benefits: [],
      skinTypes: [],
      concerns: [],
      howToUse: '',
      usageFrequency: '',
      shelfLife: '',
      precaution: '',
      specs: [],
      inStock: status !== 'out_of_stock' && status !== 'sold_out',
      stockStatus: status,
      stockLabel: stockLabels[status] || 'In stock',
      featured: index < 4,
      bestseller: false,
      isNew: isNewWithin(product.created_at),
      createdAt: product.created_at || '',
      collections: [],
    };
  });
}

function starterCategories(
  products: Product[],
  mount: string,
  assetMount: string,
  rows: StoreCategory[] = [],
): Array<{ slug: string; name: string; description: string; image: string }> {
  const seen = new Set<string>();
  const categories: Array<{ slug: string; name: string; description: string; image: string }> = [];
  // The owner's saved list (and order) wins; products only fill in when a
  // store has never saved any categories.
  const sources = rows.length
    ? rows.map((row) => {
        const wanted = String(row.name || '').trim().toLowerCase();
        const match = products.find((p) => String(p.category || '').trim().toLowerCase() === wanted && gallery(p).length);
        return { category: row.name, own: String(row.image_url || ''), product: match };
      })
    : products.map((product) => ({ category: product.category, own: '', product }));
  for (const { category, own, product } of sources) {
    const name = String(category || '').trim();
    const slug = slugify(name);
    if (!name || !slug || seen.has(slug)) continue;
    seen.add(slug);
    const image = (/^(https:\/\/|\/)/i.test(own) ? own : '') || (product ? gallery(product) : [])
      .map((url) => (url === mount || url.startsWith(`${mount}/`) ? assetMount + url.slice(mount.length) : url))
      .find((url) => /^(https:\/\/|\/)/i.test(url) || /^\/(?!\/)/.test(url)) || '';
    categories.push({
      slug,
      name,
      description: `Browse ${name.toLowerCase()}.`,
      image,
    });
  }
  return categories;
}

function replaceStarterCategories(
  text: string,
  categories: Array<{ slug: string; name: string; description: string; image: string }>,
): string {
  const marker = 'Bm=[';
  const start = text.indexOf(marker);
  if (start < 0 || text.indexOf(marker, start + marker.length) >= 0) {
    throw new Error('The skincare starter bundle does not have one replaceable category list.');
  }

  let depth = 0;
  let quote = '';
  let escaped = false;
  let end = -1;
  for (let i = start + marker.length - 1; i < text.length; i += 1) {
    const char = text[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'" || char === '`') quote = char;
    else if (char === '[') depth += 1;
    else if (char === ']') {
      depth -= 1;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  if (end < 0 || text.slice(end, end + 4) !== ',Wm=') {
    throw new Error('The skincare starter bundle category boundary changed.');
  }
  return `${text.slice(0, start)}Bm=${JSON.stringify(categories)}${text.slice(end)}`;
}

function replaceStarterCatalogue(text: string, products: Array<Record<string, unknown>>): string {
  const marker = 'Vm=[';
  const start = text.indexOf(marker);
  if (start < 0 || text.indexOf(marker, start + marker.length) >= 0) {
    throw new Error('The skincare starter bundle does not have one replaceable catalogue.');
  }

  let depth = 0;
  let quote = '';
  let escaped = false;
  let end = -1;
  for (let i = start + marker.length - 1; i < text.length; i += 1) {
    const char = text[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'" || char === '`') quote = char;
    else if (char === '[') depth += 1;
    else if (char === ']') {
      depth -= 1;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  if (end < 0 || text.slice(end, end + 4) !== ',Cd=') {
    throw new Error('The skincare starter bundle catalogue boundary changed.');
  }
  return `${text.slice(0, start)}Vm=${JSON.stringify(products)}${text.slice(end)}`;
}

/**
 * The whole per-store bundle rewrite, in order: sample copy, sample brand,
 * identity, database catalogue, palette, router basename. The template shell
 * remains unchanged; only its store-specific data is substituted per request.
 */
export function applySkinStarterBundle(
  text: string,
  store: Store,
  origin: string,
  products: Product[] = [],
  assetMount = skinStarterMountFor(store.slug),
  categoryRows: StoreCategory[] = [],
): string {
  const number = normaliseWhatsAppNumber(store.whatsapp_number) || '';
  const currency = (store.currency || 'NGN').trim() || 'NGN';
  const palette = skinPalette(store.theme);
  const copy = parsePalette(store.theme);
  const configuredDisplayName = typeof copy.display_name === 'string' ? copy.display_name.trim().slice(0, 60) : '';
  const name = configuredDisplayName || (store.name || '').trim();
  let nestedCopy: Record<string, unknown> = {};
  const nestedRaw = copy.copy;
  if (nestedRaw && typeof nestedRaw === 'object') nestedCopy = nestedRaw as Record<string, unknown>;
  else if (typeof nestedRaw === 'string' && nestedRaw.trim().startsWith('{')) {
    try { nestedCopy = JSON.parse(nestedRaw) as Record<string, unknown>; } catch (e) { nestedCopy = {}; }
  }
  const supplied = (k: string): string => {
    const v = copy[`copy_${k}`] ?? nestedCopy[k] ?? copy[k];
    return typeof v === 'string' ? v.trim() : '';
  };

  let out = text;

  // 0. Keep skincare hero and decorative photography independent from catalogue images.
  // Product photos remain exclusively in their product/category slots.
  out = applyHeroImage(out, 'skin-starter', store.theme);
  out = applyDecorativeImages(out, 'skin-starter', store.theme);
  // Ensure the home-page product grid (mode="all") shows newest uploads first
  // by actual creation timestamp rather than manual sort_order.
  out = out.replace(
    'g=(h.length>0?h:a).slice(0,l)',
    'g=(r==="all"?[...a].sort((w,k)=>(Date.parse(k.createdAt)||0)-(Date.parse(w.createdAt)||0)):(h.length>0?h:a)).slice(0,l)'
  );

  // 1. sample marketing copy
  for (const { sample, value } of skinCopyReplacements(store.theme)) {
    if (out.includes(sample)) out = out.split(sample).join(value);
  }
  /* This template's own wording, where it differs from the growth build's. */
  const own = suppliedCopyFor(store.theme);
  const blankCopy = isBlankCopyTheme(store.theme);
  const blankUiDefaults: Record<string, string> = {
    heroPrimaryCta: 'Shop now',
    featuredTitle: 'Products',
    collectionTitle: 'Shop products',
    bagEmptyTitle: 'Your bag is empty',
    bagEmptyText: 'Add products to your bag to get started.',
    bagCta: 'Order on WhatsApp',
  };
  for (const [key, sample] of Object.entries(SKIN_STARTER_SAMPLES)) {
    const value = supplied(key) || own[key] || (blankCopy ? (blankUiDefaults[key] || '') : '');
    if ((value || blankCopy) && out.includes(sample)) out = out.split(sample).join(value);
  }

  if (blankCopy) {
    [
      'Full ingredient information for this product is supplied by the vendor and will be published here once approved.',
      'Delivery: To be confirmed',
    ].forEach((sample) => { out = out.split(sample).join(''); });
  }

  // 2. the sample brand name, wherever a literal still carries it
  if (name) {
    const safe = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    out = out.split('AUREUM SKIN').join(safe);
    const wordmark = supplied('wordmark') || name;
    out = out.split('AUREUM').join(wordmark.replace(/\\/g, '\\\\').replace(/"/g, '\\"'));
    out = setConfigString(out, 'wordmark', wordmark);
    out = setConfigString(out, 'wordmarkAccent', supplied('wordmarkAccent'));
    const ritual = supplied('floatingLabel') || (blankCopy ? '' : `The ${wordmark} Ritual`);
    out = out.split('The Aureum Ritual').join(ritual.replace(/\\/g, '\\\\').replace(/"/g, '\\"'));
  }

  // 3. identity
  out = setConfigString(out, 'slug', store.slug);
  if (name) out = setConfigString(out, 'name', name);
  out = setConfigString(out, 'whatsappNumber', number);
  out = setConfigString(out, 'whatsappDisplay', number ? `+${number}` : '');
  out = setConfigString(out, 'currency', currency);
  out = setConfigString(out, 'currencySymbol', currency === 'NGN' ? '\u20a6' : '$');
  out = setConfigString(out, 'locale', currency === 'NGN' ? 'en-NG' : 'en');
  out = setConfigString(out, 'catalogueSource', 'database');
  // Another business's contact details never ship for a real store.
  out = setConfigString(out, 'email', supplied('email'));
  out = setConfigString(out, 'recipientEmail', supplied('email'));
  out = setConfigString(out, 'address', supplied('address'));
  out = setConfigString(out, 'hours', supplied('hours'));
  out = setConfigString(out, 'longDescription', supplied('longDescription'));
  out = setConfigString(out, 'orderNote', supplied('orderNote'));
  out = setConfigString(out, 'siteUrl', supplied('siteUrl') || `${origin}${skinStarterPublicPathFor(store.slug)}`);
  const seoTitle = supplied('seoTitle');
  if (seoTitle) out = setConfigString(out, 'defaultTitle', seoTitle);
  const seoDescription = supplied('seoDescription');
  if (seoDescription) out = setConfigString(out, 'defaultDescription', seoDescription);
  out = out.split('https://aureum-skin.example.com').join(`${origin}${skinStarterPublicPathFor(store.slug)}`);

  // 4. palette
  out = setPaletteTokens(out, palette);

  // 5. this store's own categories and products; never keep the sample categories.
  const storeMount = skinStarterMountFor(store.slug);
  out = replaceStarterCategories(out, starterCategories(products, storeMount, assetMount, categoryRows));
  out = replaceStarterCatalogue(
    out,
    starterProducts(products, storeMount, assetMount),
  );

  // 5b. cart isolation: keyed by the database row, not the reusable slug.
  out = applySkinCartKey(out, store);

  // 6. route table
  out = applySkinStarterBasename(out, skinStarterPublicPathFor(store.slug));

  // 7. the sample demo number must not survive anywhere.
  // The checkout gate compares the configured number against that same demo
  // sentinel, so a blanket swap would leave it asking "is this number not equal
  // to itself" and hide the checkout button on every store with a real number.
  // Retarget that comparison at the empty value first (what an unconfigured
  // store ends up holding), then sweep whatever sentinel literals remain.
  out = out.replace(/([=!]==)"2348000000000"/g, '$1""');
  out = out.split('2348000000000').join(number);
  // no blank "Size:" line on a product that has no sizes configured
  out = fixBlankSizeLine(out);

  return out;
}

/* ------------------------------------------------------------------- assets */

const TEXT_EXT = new Set(['.html', '.js', '.css', '.json', '.webmanifest']);

function extOf(pathname: string): string {
  const dot = pathname.lastIndexOf('.');
  return dot === -1 ? '' : pathname.slice(dot).toLowerCase();
}

function isBundle(rest: string): boolean {
  return /^assets\/index-[A-Za-z0-9_-]+\.js$/.test(rest);
}

function notFound(why: string): Response {
  return new Response(why, {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  });
}

async function readStarterAsset(
  env: WigEnv,
  rest: string,
  store: Store,
  origin: string,
  assetMount: string,
  products: Product[],
  categoryRows: StoreCategory[] = [],
): Promise<Response | null> {
  if (!rest || rest.includes('..') || rest.startsWith('/')) return null;

  const upstream = new Request(new URL(`/${SKIN_STARTER_TREE}/${rest}`, origin).toString(), {
    method: 'GET',
  });
  const res = await env.ASSETS.fetch(upstream);
  if (!res.ok) return null;

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('cache-control', 'public, max-age=300');

  if (!TEXT_EXT.has(extOf(rest))) return new Response(res.body, { status: 200, headers });

  let text = rewriteTreeRefs(await res.text(), assetMount);
  text = text.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  if (extOf(rest) === '.css') text += skinPaletteCss(store.theme) + SKIN_STARTER_HEADER_CSS + SKIN_HERO_CUTOUT_CSS + SKIN_HERO_CARD_CSS + SKIN_EDITORIAL_CSS + heroDesktopCssFor(store.theme);
  if (isBundle(rest)) text = applySkinStarterBundle(text, store, origin, products, assetMount, categoryRows);
  headers.set('cache-control', 'no-store');
  return new Response(text, { status: 200, headers });
}

/* ------------------------------------------------------------------- routes */

export async function skinStarterRoute(
  request: Request,
  url: URL,
  env: WigEnv
): Promise<Response | null> {
  const match = MOUNT_RE.exec(url.pathname);
  if (!match) return null;

  const slug = match[1] as string;
  const rawRest = match[2] as string;
  const pathPreview = rawRest.startsWith('p/');
  const rest = pathPreview ? rawRest.slice(2) : rawRest;
  const mount = skinStarterMountFor(slug);
  const preview = pathPreview || url.searchParams.get('preview') === '1';

  const svc = typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
  const auth = preview && svc ? { key: svc } : undefined;

  let store = await fetchStoreBySlug(slug, auth);
  if (!store) return notFound('No such store.');
  if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
  if (!isSkinStarterTenant(store)) return notFound('Store is not on the skincare starter template.');

  if (rest === '__layer/new.json') {
    const rows = await fetchStoreProducts(store.id, auth);
    return new Response(
      JSON.stringify({ store: store.slug, window_hours: NEW_WINDOW_HOURS, products: newnessRows(rows) }),
      {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
          'x-anaxx-layer': 'newness',
          'x-anaxx-store': store.slug,
        },
      }
    );
  }

  const assetMount = preview ? `${mount}/p` : mount;
  const products = isBundle(rest) ? await fetchStoreProducts(store.id, auth) : [];
  const categoryRows = isBundle(rest) ? await fetchStoreCategories(store.id, auth) : [];
  const asset = await readStarterAsset(env, rest, store, url.origin, assetMount, products, categoryRows);
  return asset ?? notFound('No such template file.');
}

/** The store's page: the template's own index.html, repointed at its mount. */
export async function skinStarterPageResponse(
  env: WigEnv,
  store: Store,
  origin: string,
  preview = false
): Promise<Response> {
  const mount = skinStarterMountFor(store.slug);
  const assetMount = preview ? `${mount}/p` : mount;
  const res = await env.ASSETS.fetch(
    new Request(new URL(`/${SKIN_STARTER_TREE}/index.html`, origin).toString(), { method: 'GET' })
  );
  if (!res.ok) {
    return new Response('The skincare starter template is not in this build.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  let html = rewriteTreeRefs(await res.text(), assetMount);
  html = html.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  html = storeTitle(html, store.name || 'Store');
  html = html.split('https://aureum-skin.example.com').join(`${origin}${skinStarterPublicPathFor(store.slug)}`);
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  html = html.replace(
    /(<meta\s+(?:property|name)\s*=\s*"og:site_name"[^>]*?content\s*=\s*")[^"]*(")/i,
    `$1${esc(store.name || '')}$2`
  );
  const tagline = (store.tagline || '').trim();
  if (tagline) {
    html = html.replace(
      /(<meta\s+name\s*=\s*"description"[^>]*?content\s*=\s*")[^"]*(")/i,
      `$1${esc(tagline)}$2`
    );
    html = html.replace(
      /(<meta\s+property\s*=\s*"og:description"[^>]*?content\s*=\s*")[^"]*(")/i,
      `$1${esc(tagline)}$2`
    );
  }
  const palette = skinPalette(store.theme);
  const chrome = palette.champagne || palette.accent;
  if (chrome) {
    html = html.replace(
      /(<meta\s+name\s*=\s*"theme-color"[^>]*?content\s*=\s*")[^"]*(")/i,
      `$1${chrome}$2`
    );
  }

  const mark = logoCss(store.logo_url);
  if (mark) html = html.replace('</head>', mark + '</head>');

  html = applyStoreChrome(html, store, `${assetMount}/favicon.svg`, `${assetMount}/__layer/new.json`, {
    wideHero: true,
  });
  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-anaxx-render': 'skin-starter-template',
      'x-anaxx-layer': 'skin-starter',
      'x-anaxx-store': store.slug,
    },
  });
}

/** Per-store logo: a circular mark in the header when the store uploaded one, nothing otherwise. */
export function logoCss(logoUrl: string | null | undefined): string {
  const raw = typeof logoUrl === 'string' ? logoUrl.trim() : '';
  if (!/^https?:\/\//i.test(raw)) return '';
  if (/favicon|strand\.svg/i.test(raw)) return '';
  const safe = raw.replace(/["\\)]/g, '');
  return `<style>.brand{align-items:center}.brand::before,.header-brand::before{content:"";display:block;align-self:center;flex:none;width:34px;height:34px;border-radius:50%;background:#fff url("${safe}") center/cover no-repeat;margin-right:.55rem}@media (min-width:900px){.brand::before,.header-brand::before{width:40px;height:40px}}</style>`;
}
