/**
 * Serves the approved ANAXX LUXURY SKINCARE GROWTH master template, file for file.
 *
 * Sibling of src/wig/serve.ts (growth) and src/wig/starter.ts (starter): same
 * contract, same rules, different template. Read serve.ts first; this module
 * only adds what this template needs and never replaces the shared rewrites.
 *
 *   1. the tree is public/skin-growth/, copied verbatim from the template's own
 *      `npm run build` output (sha256 of every file recorded in the port test),
 *   2. it is a compiled React app whose entire per-store seam is one minified
 *      config object (`const J={slug:…,name:…,palette:{…}}`) plus one Supabase
 *      config literal (`{url:"https://YOUR-PROJECT.supabase.co",anonKey:…}`).
 *      Both are rewritten in memory on the way out, key by key, from the store's
 *      own row (see applySkinBundle). Nothing on disk changes,
 *   3. its copy is compiled into the bundle too, so the sample marketing lines
 *      are swapped by src/wig/skin-copy.ts, and its palette is derived by
 *      src/wig/skin-palette.ts,
 *   4. it fetches its own catalogue from `${url}/rest/v1/…`, so `url` is pointed
 *      at this runtime's bridge (…/__db) and ?preview=1 works for drafts under
 *      the service credential, exactly as the wig layer does.
 *
 * Paths: a store lives at /s/<slug>, so this template mounts at /tpl-skin/<slug>
 * (its own namespace; growth keeps /tpl/, starter keeps /tpl-starter/).
 */

import { fetchStoreBySlug, fetchStoreCategories, fetchStoreProducts } from '../lib/api';
import { storeGate } from '../lib/gate';
import { isSkinGrowth, parsePalette, resolveTier } from '../lib/theme';
import { gallery, type Product, type Store } from '../lib/types';
import { rewriteTreeRefs, storeTitle, type WigEnv } from './serve';
import { skinCopyReplacements, isBlankCopyTheme } from './skin-copy';
import { applyDecorativeImages, applyHeroImage, heroDesktopCssFor, SKIN_HERO_CUTOUT_CSS, SKIN_HERO_CARD_CSS } from './hero-image';
import { applyStoreChrome, NEW_WINDOW_HOURS, newnessRows } from './store-chrome';
import { skinPalette, skinPaletteCss } from './skin-palette';
import { SKIN_REVEAL_CSS, SKIN_TOKEN_CSS } from './skin-tokens';
import { SKIN_EDITORIAL_CSS } from './skin-editorial';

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

export const SKIN_TREE = 'skin-growth';

/** The mount namespace. Distinct from /tpl/ (growth) and /tpl-starter/ (starter). */
const MOUNT_RE = /^\/tpl-skin\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(.+)$/;

/** The token the template presents to itself as its data credential. */
const BRIDGE_KEY = 'anaxx-runtime-bridge';

/**
 * Bag storage key per store.
 *
 * The template does not take the key from config: it compiles
 * `` `${config.slug}_cart_v1` `` into the bundle, so the store's own slug is the
 * key. This mirrors exactly what the served bundle computes, which is what the
 * per-store cart test asserts.
 */
export function skinCartKey(slug: string, storeId = ''): string {
  return storeId ? `${slug}_${storeId}_cart_v1` : `${slug}_cart_v1`;
}

/** Point the bundle's `${slug}_cart_v1` literal at the database row's own key. */
export function applySkinCartKey(text: string, store: Store): string {
  return text.replace(/`\$\{\w+\.slug\}_cart_v1`/, () => JSON.stringify(skinCartKey(store.slug, store.id)));
}

export function skinPublicPathFor(slug: string): string {
  return `/s/${slug}`;
}

export function skinMountFor(slug: string): string {
  return `/tpl-skin/${slug}`;
}

/**
 * The one recognition rule: the store opts in through its own theme JSON (its
 * own marker, disjoint from the wig markers) AND it is on the growth tier.
 */
export function isSkinGrowthTenant(store: Store): boolean {
  if (!isSkinGrowth(store.theme)) return false;
  const { tier } = resolveTier({ slug: store.slug, dbTier: store.tier });
  return tier === 'growth';
}

/* ------------------------------------------------------------ substitutions */

/**
 * THE basename substitution.
 *
 * The template mounts <BrowserRouter> with no basename, so on /s/<slug> its
 * route table would match nothing. In the compiled bundle that prop is
 * `basename:t` passed to react-router's Router, whose own default is the single
 * literal `basename:t="/"`. That default is replaced with the store's public
 * path, in memory. Exactly one occurrence exists (the port test holds it there).
 */
export function applySkinBasename(text: string, basename: string): string {
  return text.replace('basename:t="/"', `basename:t=${JSON.stringify(basename)}`);
}

function js(v: string | null | undefined): string {
  return JSON.stringify(v == null ? '' : v);
}

/** Digits only, international format: the shape the template's wa.me links need. */
function digits(raw: string | null | undefined): string {
  return (raw || '').replace(/[^\d]/g, '');
}

function prettyNumber(raw: string): string {
  const d = digits(raw);
  if (!d) return '';
  return `+${d}`;
}

/** Replace `key:"old"` (exact, one occurrence) with `key:"new"`, if present. */
function setConfigString(text: string, key: string, value: string): string {
  const re = new RegExp(`(\\b${key}:)("(?:[^"\\\\]|\\\\.)*")`);
  if (!re.test(text)) return text;
  return text.replace(re, `$1${js(value)}`);
}

/** Replace `key:"#HEX"` palette tokens, one key at a time, in place. */
function setPaletteTokens(text: string, palette: Record<string, string>): string {
  let out = text;
  for (const [key, hex] of Object.entries(palette)) {
    const re = new RegExp(`(\\b${key}:)"#[0-9A-Fa-f]{3,8}"`);
    if (re.test(out)) out = out.replace(re, `$1${js(hex)}`);
  }
  return out;
}

/**
 * The whole per-store bundle rewrite, in one place and in this order:
 *
 *   1. copy  - the sample marketing literals (they carry the sample brand name,
 *              so they must go first; see src/wig/skin-copy.ts),
 *   2. brand - whatever literal still carries the sample name (alt text, labels),
 *   3. config- slug, name, WhatsApp, email, currency, address, hours, seo,
 *   4. palette - the seventeen colour tokens, derived from the store's theme,
 *   5. data  - the Supabase url/key literals become this runtime's bridge,
 *   6. route - the router basename,
 *   7. guard - the template refuses WhatsApp checkout when the number equals the
 *              sample's; a real store keeps its own number there, so the
 *              comparison is made against empty instead. Otherwise every store
 *              would keep a dead "order on WhatsApp" path.
 *
 * Every replacement is a string swap on the response body; the file on disk and
 * its sha256 stay identical.
 */
export interface SkinFacts {
  products: number;
  categories: Array<{ name: string; slug: string; image?: string }>;
  blankCopy?: boolean;
}

/** Store currency symbol and locale for the supported storefront markets. */
export function skinCurrencySymbol(currencyRaw: string): string {
  const currency = (currencyRaw || 'NGN').trim().toUpperCase();
  const symbols: Record<string, string> = {
    NGN: '₦', KES: 'KSh', GHS: 'GH₵', ZAR: 'R', AED: 'د.إ',
    SAR: 'ر.س', USD: '\u0024', EUR: '€', GBP: '£',
  };
  return symbols[currency] || currency;
}

export function skinCurrencyLocale(currencyRaw: string): string {
  const currency = (currencyRaw || 'NGN').trim().toUpperCase();
  const locales: Record<string, string> = {
    NGN: 'en-NG', KES: 'en-KE', GHS: 'en-GH', ZAR: 'en-ZA',
    AED: 'en-AE', SAR: 'en-SA', USD: 'en-US', EUR: 'en-IE', GBP: 'en-GB',
  };
  return locales[currency] || 'en';
}

export function applySkinBundle(
  text: string,
  store: Store,
  bridgeUrl: string,
  facts?: SkinFacts
): string {
  const number = digits(store.whatsapp_number);
  const currency = (store.currency || 'NGN').trim() || 'NGN';
  const palette = skinPalette(store.theme);
  const copy = parsePalette(store.theme);
  const configuredDisplayName = typeof copy.display_name === 'string' ? copy.display_name.trim().slice(0, 60) : '';
  const name = configuredDisplayName || (store.name || '').trim();
  const blankCopy = isBlankCopyTheme(store.theme);
  const supplied = (k: string): string => {
    const v = copy[`copy_${k}`] ?? copy[k];
    return typeof v === 'string' ? v.trim() : '';
  };

  let out = text;

  // 0. The skincare hero and decorative slots are independently configured. Product photography
  // belongs to the catalogue and must never be promoted into the hero slot.
  out = applyHeroImage(out, 'skin-growth', store.theme);
  out = applyDecorativeImages(out, 'skin-growth', store.theme);

  out = applySkinCartKey(out, store);

  // 1. sample copy literals
  for (const { sample, value } of skinCopyReplacements(store.theme)) {
    if (out.includes(sample)) out = out.split(sample).join(value);
  }

  // 2. sample brand name, in whatever literal is left (alt text, labels, seo)
  if (name) {
    const safe = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    out = out.split('AUREUM SKIN').join(safe);
    const wordmark = supplied('wordmark') || name;
    const wordmarkSafe = wordmark.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    out = out.split('AUREUM').join(wordmarkSafe);
    // The growth build also contains a Néria-specific signature and quote
    // attribution outside the config object. Replace those literals per store.
    out = out.split('The Néria Skin philosophy').join(blankCopy ? '' : `The ${wordmarkSafe} philosophy`);
    out = out.split('Néria').join(wordmarkSafe);
    out = out.split('Premium contemporary skincare').join(blankCopy ? '' : 'Skincare collection');
    // The hero's floating card is labelled with the sample's ritual name; a
    // real store either supplies its own label or gets its own name in it.
    const ritual = supplied('floatingLabel') || (blankCopy ? '' : `The ${wordmark} Ritual`);
    out = out.split('The Aureum Ritual').join(ritual.replace(/\\/g, '\\\\').replace(/"/g, '\\"'));
  }

  // 3. identity
  out = setConfigString(out, 'slug', store.slug);
  if (name) out = setConfigString(out, 'name', name);
  const wordmark = supplied('wordmark') || name;
  if (wordmark) out = setConfigString(out, 'wordmark', wordmark);
  out = setConfigString(out, 'wordmarkAccent', supplied('wordmarkAccent'));
  if (number) {
    out = setConfigString(out, 'whatsappNumber', number);
    out = setConfigString(out, 'whatsappDisplay', prettyNumber(number));
  }
  const note = supplied('whatsappNote');
  if (note) out = setConfigString(out, 'whatsappNote', note);
  out = setConfigString(out, 'currency', currency);
  out = setConfigString(out, 'currencySymbol', skinCurrencySymbol(currency));
  out = setConfigString(out, 'locale', skinCurrencyLocale(currency));
  const email = supplied('email');
  // The sample address/email/hours are another business's details. A store that
  // supplies none of them ships an empty value, never the sample's.
  out = setConfigString(out, 'email', email);
  out = setConfigString(out, 'recipientEmail', email);
  const address = supplied('address');
  out = setConfigString(out, 'address', address);
  const hours = supplied('hours');
  out = setConfigString(out, 'hours', hours);
  // Its canonical links point at the store's own public page.
  const siteUrl = supplied('siteUrl') || `${new URL(bridgeUrl).origin}${skinPublicPathFor(store.slug)}`;
  out = setConfigString(out, 'siteUrl', siteUrl);
  const longDescription = supplied('longDescription');
  if (longDescription) out = setConfigString(out, 'longDescription', longDescription);
  const seoTitle = supplied('seoTitle');
  if (seoTitle) out = setConfigString(out, 'defaultTitle', seoTitle);
  const seoDescription = supplied('seoDescription');
  if (seoDescription) out = setConfigString(out, 'defaultDescription', seoDescription);
  // The bag key needs no rewrite: the bundle builds it from `slug` (above), so
  // two skincare stores never share a bag.

  // 4. palette
  out = setPaletteTokens(out, palette);

  // 5. the data bridge
  out = out.replace('"https://YOUR-PROJECT.supabase.co"', js(bridgeUrl));
  out = out.replace('"YOUR_PUBLISHABLE_KEY"', js(BRIDGE_KEY));

  // 6. route table
  out = applySkinBasename(out, skinPublicPathFor(store.slug));

  // 7. the WhatsApp "is a number configured" guard, which the sample number is
  // compiled into as a comparison. Neutralise the comparison first so the
  // per-store rewrite below can never turn it into "this number is not itself".
  out = out.replace(/([=!]==)"2348000000000"/g, '$1""');
  out = out.split('"2348000000000"').join('""');

  // 8. no blank "Size:" line on a product that has no sizes configured
  out = fixBlankSizeLine(out);
  out = out.replace('r.push(`   Size: ${a.size}`)', 'a.size&&r.push(`   Size: ${a.size}`)');

  // 8. the sample brand's own trade figures and curated edits
  if (facts) out = applySkinFacts(out, facts);

  // A fresh store has no ingredient, delivery or policy copy yet. Remove the
  // template author's customer-facing setup notes rather than showing them as
  // public content. Functional form labels and shopping controls remain intact.
  if (blankCopy) {
    [
      'Full ingredient information for this product is supplied by the vendor and will be published here once approved.',
      'Delivery: To be confirmed',
      'Total: To be confirmed (including delivery)',
    ].forEach((sample) => { out = out.split(sample).join(''); });
    const setupNote = 'l.jsxs("p",{className:"form-hint",style:{marginTop:"16px",color:"var(--forest-soft)"},children:[l.jsx("strong",{children:"Note:"})," The WhatsApp number is currently set to a placeholder (",O.phoneDisplay,"). Update it in ",l.jsx("code",{children:"src/config/store-config.ts"})," before going live."]})';
    // It is the right-hand side of `!configured && …`, so something must remain.
    out = out.split(setupNote).join('null');
  }

  // The compiled renderer nests the category label inside its media wrapper.
  // Omitting only the <img> leaves an empty wrapper and overlay when no image
  // is configured. Replace the complete media node instead: image-backed cards
  // retain the original markup; text-only cards keep their label in a normal-flow
  // wrapper with dedicated styling, without an empty media container.
  const categoryMedia =
    'l.jsxs("div",{className:"category-card__media",children:[l.jsx("img",{src:e.image,alt:e.name,className:"category-card__img",loading:"lazy",sizes:"(max-width: 680px) 50vw, (max-width: 1180px) 33vw, 16vw"}),l.jsx("div",{className:"category-card__overlay","aria-hidden":"true"}),l.jsxs("div",{className:"category-card__label-wrap",children:[l.jsx("h3",{className:"category-card__name",children:e.name}),l.jsxs("span",{className:"category-card__cta",children:["Shop now",l.jsx("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.5","aria-hidden":"true",children:l.jsx("path",{d:"M5 12h14M13 6l6 6-6 6"})})]})]})]})';
  const textOnlyCategory =
    'l.jsx("div",{className:"category-card__label-wrap category-card__label-wrap--text-only",children:[l.jsx("h3",{className:"category-card__name",children:e.name}),l.jsxs("span",{className:"category-card__cta",children:["Shop now",l.jsx("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.5","aria-hidden":"true",children:l.jsx("path",{d:"M5 12h14M13 6l6 6-6 6"})})]})]})';
  if (out.includes(categoryMedia)) {
    out = out.split(categoryMedia).join(`e.image&&e.image.trim()?${categoryMedia}:${textOnlyCategory}`);
  }

  return out;
}

/* ------------------------------------------------------------------- assets */

const SAMPLE_STATS =
  'stats:[{value:"16",label:"Curated essentials"},{value:"8",label:"Skincare categories"},{value:"Everyday",label:"Ritual-focused care"}]';

function escapeJs(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}


const SAMPLE_CAT_DESC =
  'Eight considered categories, each curated to help you build a routine that feels personal and effortless.';

const CONCERNS_EMPTY =
  'Aa=[' +
  [
    'dryness|Dryness',
    'uneven-tone|Uneven-looking tone',
    'dullness|Dullness',
    'excess-oil|Excess oil',
    'blemish-prone|Blemish-prone skin',
    'dehydrated-skin|Dehydrated skin',
  ]
    .map((row) => {
      const [slug, name] = row.split('|');
      return `{slug:"${slug}",name:"${name}",description:""}`;
    })
    .join(',') +
  ']';

function replaceArrayAfter(text: string, marker: string, literal: string): string {
  const i = text.indexOf(marker);
  if (i === -1) return text;
  let j = i + marker.length;
  let depth = 1;
  let quote: string | null = null;
  for (; j < text.length; j++) {
    const ch = text[j];
    if (quote) {
      if (ch === '\\') j++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    else if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) {
        return text.slice(0, i) + literal + text.slice(j + 1);
      }
    }
  }
  return text;
}

export function applySkinFacts(text: string, facts: SkinFacts): string {
  let out = text;

  const products = Math.max(0, facts.products | 0);
  const categories = facts.categories.filter((c) => c && c.name);
  const rebuilt = facts.blankCopy || (!products && !categories.length)
    ? 'stats:[]'
    : `stats:[{value:"${products}",label:"Curated essentials"},` +
      `{value:"${categories.length}",label:"Skincare categories"},` +
      '{value:"Everyday",label:"Ritual-focused care"}]';
  if (out.includes(SAMPLE_STATS)) out = out.split(SAMPLE_STATS).join(rebuilt);

  const tiles = categories.map(
    (c) => `{slug:"${escapeJs(c.slug)}",name:"${escapeJs(c.name)}",description:"",image:${JSON.stringify(c.image || '')}}`
  );
  out = replaceArrayAfter(out, '$n=[{slug:"cleansers"', `$n=[${tiles.join(',')}]`);

  // The footer's "Shop" column ships with the sample brand's categories, which
  // lead nowhere in a real store. List this store's own instead.
  const footer = [{ name: 'Shop All', href: '/shop' }, ...categories.map((c) => ({ name: c.name, href: `/category/${c.slug}` }))]
    .map((c) => `{label:"${escapeJs(c.name)}",href:"${escapeJs(c.href)}"}`);
  out = replaceArrayAfter(out, 'footerShop:[', `footerShop:[${footer.join(',')}]`);

  out = replaceArrayAfter(out, 'as=[{slug:"morning-ritual"', 'as=[]');

  const n = categories.length;
  out = out.split(SAMPLE_CAT_DESC).join(
    facts.blankCopy ? '' : `${n} considered ${n === 1 ? 'category' : 'categories'}, each curated to help you build a routine that feels personal and effortless.`
  );

  out = replaceArrayAfter(out, 'Aa=[{slug:"dryness"', CONCERNS_EMPTY);

  return out;
}

export async function skinFactsFor(
  store: Store,
  opts: { key?: string } = {}
): Promise<SkinFacts> {
  try {
    const [products, rows] = await Promise.all([
      fetchStoreProducts(store.id, { limit: 500, ...opts }),
      fetchStoreCategories(store.id, { limit: 100, ...opts }),
    ]);
    const imageFor = (name: string): string => {
      const match = products.find(
        (product) =>
          String(product.category || '').trim().toLowerCase() === name.toLowerCase() &&
          gallery(product).some((url) => /^(https:\/\/|\/)/i.test(url)),
      );
      return match ? gallery(match).find((url) => /^(https:\/\/|\/)/i.test(url)) || '' : '';
    };
    const named = rows
      .map((c) => ({ name: String(c.name || '').trim(), own: String(c.image_url || '').trim() }))
      .filter((c) => c.name)
      .map((c) => ({ name: c.name, slug: slugifyCategory(c.name), image: /^(https:\/\/|\/)/i.test(c.own) ? c.own : imageFor(c.name) }));
    const categories = named.length
      ? named
      : [...new Set(products.map((p) => (p.category || '').trim()).filter(Boolean))].map(
          (name) => ({ name, slug: slugifyCategory(name), image: imageFor(name) })
        );
    return { products: products.length, categories, blankCopy: isBlankCopyTheme(store.theme) };
  } catch {
    return { products: 0, categories: [], blankCopy: isBlankCopyTheme(store.theme) };
  }
}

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

function json(body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extra,
    },
  });
}

/** public/skin-layer/ holds this template's one additive stylesheet. */
const SKIN_LAYER: Record<string, string> = {
  '__layer/skin.css': 'skin.css',
  '__layer/skin-motion.css': 'skin-motion.css',
  '__layer/skin-motion.js': 'skin-motion.js',
};

/**
 * The approved master's entry imported only globals.css and never tokens.css,
 * so its built stylesheet uses 33 custom properties it never defines: the hero
 * heading's var(--text-hero) and var(--serif) resolve to nothing and the browser
 * paints it at 16px Times New Roman. The copied files stay byte-identical on
 * disk (port rule), so the token layer is appended in memory here, followed by
 * the reveal repair: the template hides every section behind .reveal{opacity:0}
 * until its IntersectionObserver fires, and sections mounted after that snapshot
 * never became visible. Both are the template's own values, restated in memory.
 */
export function repairSkinCss(text: string, themeRaw?: unknown): string {
  let out = text;
  if (!/--text-hero\s*:/.test(out)) out += `\n${SKIN_TOKEN_CSS}`;
  if (themeRaw !== undefined) out += skinPaletteCss(themeRaw);
  out += `\n${SKIN_REVEAL_CSS}\n${SKIN_HERO_CUTOUT_CSS}\n${SKIN_HERO_CARD_CSS}\n${SKIN_EDITORIAL_CSS}\n${heroDesktopCssFor(themeRaw)}`;
  return out;
}

async function readSkinAsset(
  env: WigEnv,
  rest: string,
  store: Store,
  origin: string,
  assetMount: string,
  bridgeUrl: string
): Promise<Response | null> {
  if (!rest || rest.includes('..') || rest.startsWith('/')) return null;

  const upstream = new Request(new URL(`/${SKIN_TREE}/${rest}`, origin).toString(), { method: 'GET' });
  const res = await env.ASSETS.fetch(upstream);
  if (!res.ok) return null;

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('cache-control', 'public, max-age=300');

  if (!TEXT_EXT.has(extOf(rest))) return new Response(res.body, { status: 200, headers });

  let text = rewriteTreeRefs(await res.text(), assetMount);
  text = text.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  if (extOf(rest) === '.css') text = repairSkinCss(text, store.theme);
  if (isBundle(rest)) {
    const svc = typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
    const previewRead = bridgeUrl.includes('/__db/preview');
    const facts = await skinFactsFor(store, previewRead && svc ? { key: svc } : {});
    text = applySkinBundle(text, store, bridgeUrl, facts);
  }
  headers.set('cache-control', 'no-store');
  return new Response(text, { status: 200, headers });
}

/* --------------------------------------------------------------------- data */

export function skinStoreRowFor(store: Store) {
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    tagline: store.tagline ?? null,
    whatsapp_number: store.whatsapp_number ?? null,
    currency: store.currency ?? null,
  };
}

export function skinProductRows(products: Product[], mount: string, assetMount: string): unknown[] {
  const rows = products.map((p) => ({
    ...p,
    image_url: repoint(p.image_url, mount, assetMount),
    images: Array.isArray((p as unknown as { images?: string[] }).images)
      ? ((p as unknown as { images: string[] }).images).map((u) => repoint(u, mount, assetMount))
      : (p as unknown as { images?: string[] }).images,
  }));
  return rows as unknown[];
}

function repoint(value: string | null | undefined, mount: string, assetMount: string): string | null {
  if (typeof value !== 'string') return value ?? null;
  if (mount === assetMount) return value;
  return value === mount || value.startsWith(`${mount}/`)
    ? assetMount + value.slice(mount.length)
    : value;
}

/* ------------------------------------------------------------------- routes */

export async function skinGrowthRoute(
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
  const mount = skinMountFor(slug);
  const preview =
    pathPreview || rest.startsWith('__db/preview/') || url.searchParams.get('preview') === '1';

  const svc = typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
  const auth = preview && svc ? { key: svc } : undefined;

  const lookup = async (): Promise<Store | null> => {
    let store = await fetchStoreBySlug(slug, auth);
    return store;
  };

  const layerFile = SKIN_LAYER[rest];
  if (layerFile) {
    const upstream = new Request(new URL(`/skin-layer/${layerFile}`, url.origin).toString(), {
      method: 'GET',
    });
    const res = await env.ASSETS.fetch(upstream);
    if (!res.ok) return notFound('The skin layer is not in this build.');
    const layerStore = await lookup();
    const isCss = layerFile.endsWith('.css');
    const body = await res.text();
    const content = isCss ? body + logoCss(layerStore?.logo_url) : body;
    return new Response(content, {
      status: 200,
      headers: {
        'content-type': isCss ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8',
        'cache-control': 'no-store',
        'x-anaxx-layer': 'skin-growth',
      },
    });
  }

  if (rest === '__layer/new.json') {
    /* Newness for this store only, decided server-side from the product's own
       created_at: the client never gets to call a product new on its own clock. */
    const store = await lookup();
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isSkinGrowthTenant(store)) return notFound('Store is not on the skincare growth template.');
    const rows = await fetchStoreProducts(store.id, auth);
    return json(
      { store: store.slug, window_hours: NEW_WINDOW_HOURS, products: newnessRows(rows) },
      { 'x-anaxx-layer': 'newness', 'x-anaxx-store': store.slug }
    );
  }

  const bridgeMatch = /^__db(?:\/preview)?\/rest\/v1\/(stores|store_products)$/.exec(rest);
  const isBridge = bridgeMatch !== null;

  if (!isBridge) {
    /* A template file. Identity is baked into the bundle, so the store resolves
       first: an unpublished store's script must never be served. */
    const store = await lookup();
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isSkinGrowthTenant(store)) return notFound('Store is not on the skincare growth template.');
    const assetMount = preview ? `${mount}/p` : mount;
    const bridgeUrl = `${url.origin}${mount}/__db${preview ? '/preview' : ''}`;
    const asset = await readSkinAsset(env, rest, store, url.origin, assetMount, bridgeUrl);
    return asset ?? notFound('No such template file.');
  }

  const store = await lookup();
  if (!store) return notFound('No such store.');
  if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
  if (!isSkinGrowthTenant(store)) return notFound('Store is not on the skincare growth template.');

  if (bridgeMatch![1] === 'stores') {
    const wanted = url.searchParams.get('slug');
    if (wanted && wanted.startsWith('eq.') && wanted.slice(3) !== store.slug) {
      return notFound('This bridge serves one store.');
    }
    return json([skinStoreRowFor(store)], {
      'x-anaxx-bridge': 'stores',
      'x-anaxx-store': store.slug,
    });
  }

  const assetMount = preview ? `${mount}/p` : mount;
  const products = skinProductRows(await fetchStoreProducts(store.id, auth), mount, assetMount);
  return json(products, { 'x-anaxx-bridge': 'products', 'x-anaxx-store': store.slug });
}

/** The store's page: the template's own index.html, repointed at its mount. */
export async function skinGrowthPageResponse(
  env: WigEnv,
  store: Store,
  origin: string,
  preview = false
): Promise<Response> {
  const mount = skinMountFor(store.slug);
  const assetMount = preview ? `${mount}/p` : mount;
  const res = await env.ASSETS.fetch(
    new Request(new URL(`/${SKIN_TREE}/index.html`, origin).toString(), { method: 'GET' })
  );
  if (!res.ok) {
    return new Response('The skincare growth template is not in this build.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  let html = rewriteTreeRefs(await res.text(), assetMount);
  html = html.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  html = storeTitle(html, store.name || 'Store');
  // The template's canonical and og:url still name the sample tenant's domain.
  // Every one of them becomes this store's own public page.
  html = html.split('https://aureum-skin.example.com').join(`${origin}${skinPublicPathFor(store.slug)}`);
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
  // The store's accent drives the browser chrome too, when it has one.
  const palette = skinPalette(store.theme);
  const chrome = palette.champagne || palette.accent;
  if (chrome) {
    html = html.replace(
      /(<meta\s+name\s*=\s*"theme-color"[^>]*?content\s*=\s*")[^"]*(")/i,
      `$1${chrome}$2`
    );
  }

  html = injectSkinLayer(html, assetMount);
  html = applyStoreChrome(html, store, `${assetMount}/favicon.svg`, `${assetMount}/__layer/new.json`, {
    wideHero: true,
  });
  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-anaxx-render': 'skin-growth-template',
      'x-anaxx-layer': 'skin-growth',
      'x-anaxx-store': store.slug,
    },
  });
}

/**
 * The template's one additive stylesheet, appended after its own: the mobile
 * cart control belongs in the dock alone, so the header trigger is hidden where
 * the dock shows. Nothing else is styled; the design stays the approved one.
 */
export function injectSkinLayer(html: string, mount: string): string {
  const link = `<link rel="stylesheet" href="${mount}/__layer/skin.css" />\n    <link rel="stylesheet" href="${mount}/__layer/skin-motion.css" />\n    <script defer src="${mount}/__layer/skin-motion.js"></script>`;
  /* Interior reading pages carry no dock and no floating WhatsApp button, so the
     copy is not covered. The flag is set from the served URL on first paint and
     kept in step with client-side navigation, which is what the template's
     router does between pages. */
  const marker = `<script>(function(){var INNER=/^\\/(about|our-story|our-philosophy|philosophy|contact|faq|faqs|privacy|terms|returns|delivery|policies|shipping|pages)(\\/|$)/;function set(){var parts=location.pathname.split('/s/');var rest=parts.length>1?('/'+parts[1].split('/').slice(1).join('/')):location.pathname;document.documentElement.setAttribute('data-ax-inner',INNER.test(rest)?'1':'0');}set();var p=history.pushState;history.pushState=function(){var r=p.apply(this,arguments);set();return r};var q=history.replaceState;history.replaceState=function(){var r=q.apply(this,arguments);set();return r};addEventListener('popstate',set);})();</script>`;
  return html.replace(/<\/head>/i, `    ${link}\n    ${marker}\n  </head>`);
}

/** Per-store CSS: a circular logo in the header when the store uploaded one, nothing otherwise. */
export function logoCss(logoUrl: string | null | undefined): string {
  const raw = typeof logoUrl === 'string' ? logoUrl.trim() : '';
  if (!/^https?:\/\//i.test(raw)) return '';
  if (/favicon|strand\.svg/i.test(raw)) return '';
  const safe = raw.replace(/["\\)]/g, '');
  return `\n/* uploaded store logo: circular, never a box, never stretched */\n` +
    `.brand{align-items:center}.brand::before,.header-brand::before{content:"";display:block;align-self:center;flex:none;width:34px;height:34px;border-radius:50%;background:#fff url("${safe}") center/cover no-repeat;margin-right:.55rem}\n` +
    `@media (min-width:900px){.brand::before,.header-brand::before{width:40px;height:40px}}\n`;
}
, EUR: '€', GBP: '£',
  };
  return symbols[currency] || currency;
}

export function skinCurrencyLocale(currencyRaw: string): string {
  const currency = (currencyRaw || 'NGN').trim().toUpperCase();
  const locales: Record<string, string> = {
    NGN: 'en-NG', KES: 'en-KE', GHS: 'en-GH', ZAR: 'en-ZA',
    AED: 'en-AE', SAR: 'en-SA', USD: 'en-US', EUR: 'en-IE', GBP: 'en-GB',
  };
  return locales[currency] || 'en';
}

export function applySkinBundle(
  text: string,
  store: Store,
  bridgeUrl: string,
  facts?: SkinFacts
): string {
  const number = digits(store.whatsapp_number);
  const currency = (store.currency || 'NGN').trim() || 'NGN';
  const palette = skinPalette(store.theme);
  const copy = parsePalette(store.theme);
  const configuredDisplayName = typeof copy.display_name === 'string' ? copy.display_name.trim().slice(0, 60) : '';
  const name = configuredDisplayName || (store.name || '').trim();
  const blankCopy = isBlankCopyTheme(store.theme);
  const supplied = (k: string): string => {
    const v = copy[`copy_${k}`] ?? copy[k];
    return typeof v === 'string' ? v.trim() : '';
  };

  let out = text;

  // 0. The skincare hero and decorative slots are independently configured. Product photography
  // belongs to the catalogue and must never be promoted into the hero slot.
  out = applyHeroImage(out, 'skin-growth', store.theme);
  out = applyDecorativeImages(out, 'skin-growth', store.theme);

  out = applySkinCartKey(out, store);

  // 1. sample copy literals
  for (const { sample, value } of skinCopyReplacements(store.theme)) {
    if (out.includes(sample)) out = out.split(sample).join(value);
  }

  // 2. sample brand name, in whatever literal is left (alt text, labels, seo)
  if (name) {
    const safe = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    out = out.split('AUREUM SKIN').join(safe);
    const wordmark = supplied('wordmark') || name;
    const wordmarkSafe = wordmark.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    out = out.split('AUREUM').join(wordmarkSafe);
    // The growth build also contains a Néria-specific signature and quote
    // attribution outside the config object. Replace those literals per store.
    out = out.split('The Néria Skin philosophy').join(blankCopy ? '' : `The ${wordmarkSafe} philosophy`);
    out = out.split('Néria').join(wordmarkSafe);
    out = out.split('Premium contemporary skincare').join(blankCopy ? '' : 'Skincare collection');
    // The hero's floating card is labelled with the sample's ritual name; a
    // real store either supplies its own label or gets its own name in it.
    const ritual = supplied('floatingLabel') || (blankCopy ? '' : `The ${wordmark} Ritual`);
    out = out.split('The Aureum Ritual').join(ritual.replace(/\\/g, '\\\\').replace(/"/g, '\\"'));
  }

  // 3. identity
  out = setConfigString(out, 'slug', store.slug);
  if (name) out = setConfigString(out, 'name', name);
  const wordmark = supplied('wordmark') || name;
  if (wordmark) out = setConfigString(out, 'wordmark', wordmark);
  out = setConfigString(out, 'wordmarkAccent', supplied('wordmarkAccent'));
  if (number) {
    out = setConfigString(out, 'whatsappNumber', number);
    out = setConfigString(out, 'whatsappDisplay', prettyNumber(number));
  }
  const note = supplied('whatsappNote');
  if (note) out = setConfigString(out, 'whatsappNote', note);
  out = setConfigString(out, 'currency', currency);
  out = setConfigString(out, 'currencySymbol', currency === 'NGN' ? '\u20a6' : `$${''}`);
  out = setConfigString(out, 'locale', currency === 'NGN' ? 'en-NG' : 'en');
  const email = supplied('email');
  // The sample address/email/hours are another business's details. A store that
  // supplies none of them ships an empty value, never the sample's.
  out = setConfigString(out, 'email', email);
  out = setConfigString(out, 'recipientEmail', email);
  const address = supplied('address');
  out = setConfigString(out, 'address', address);
  const hours = supplied('hours');
  out = setConfigString(out, 'hours', hours);
  // Its canonical links point at the store's own public page.
  const siteUrl = supplied('siteUrl') || `${new URL(bridgeUrl).origin}${skinPublicPathFor(store.slug)}`;
  out = setConfigString(out, 'siteUrl', siteUrl);
  const longDescription = supplied('longDescription');
  if (longDescription) out = setConfigString(out, 'longDescription', longDescription);
  const seoTitle = supplied('seoTitle');
  if (seoTitle) out = setConfigString(out, 'defaultTitle', seoTitle);
  const seoDescription = supplied('seoDescription');
  if (seoDescription) out = setConfigString(out, 'defaultDescription', seoDescription);
  // The bag key needs no rewrite: the bundle builds it from `slug` (above), so
  // two skincare stores never share a bag.

  // 4. palette
  out = setPaletteTokens(out, palette);

  // 5. the data bridge
  out = out.replace('"https://YOUR-PROJECT.supabase.co"', js(bridgeUrl));
  out = out.replace('"YOUR_PUBLISHABLE_KEY"', js(BRIDGE_KEY));

  // 6. route table
  out = applySkinBasename(out, skinPublicPathFor(store.slug));

  // 7. the WhatsApp "is a number configured" guard, which the sample number is
  // compiled into as a comparison. Neutralise the comparison first so the
  // per-store rewrite below can never turn it into "this number is not itself".
  out = out.replace(/([=!]==)"2348000000000"/g, '$1""');
  out = out.split('"2348000000000"').join('""');

  // 8. no blank "Size:" line on a product that has no sizes configured
  out = fixBlankSizeLine(out);
  out = out.replace('r.push(`   Size: ${a.size}`)', 'a.size&&r.push(`   Size: ${a.size}`)');

  // 8. the sample brand's own trade figures and curated edits
  if (facts) out = applySkinFacts(out, facts);

  // A fresh store has no ingredient, delivery or policy copy yet. Remove the
  // template author's customer-facing setup notes rather than showing them as
  // public content. Functional form labels and shopping controls remain intact.
  if (blankCopy) {
    [
      'Full ingredient information for this product is supplied by the vendor and will be published here once approved.',
      'Delivery: To be confirmed',
      'Total: To be confirmed (including delivery)',
    ].forEach((sample) => { out = out.split(sample).join(''); });
    const setupNote = 'l.jsxs("p",{className:"form-hint",style:{marginTop:"16px",color:"var(--forest-soft)"},children:[l.jsx("strong",{children:"Note:"})," The WhatsApp number is currently set to a placeholder (",O.phoneDisplay,"). Update it in ",l.jsx("code",{children:"src/config/store-config.ts"})," before going live."]})';
    // It is the right-hand side of `!configured && …`, so something must remain.
    out = out.split(setupNote).join('null');
  }

  // The compiled renderer nests the category label inside its media wrapper.
  // Omitting only the <img> leaves an empty wrapper and overlay when no image
  // is configured. Replace the complete media node instead: image-backed cards
  // retain the original markup; text-only cards keep their label in a normal-flow
  // wrapper with dedicated styling, without an empty media container.
  const categoryMedia =
    'l.jsxs("div",{className:"category-card__media",children:[l.jsx("img",{src:e.image,alt:e.name,className:"category-card__img",loading:"lazy",sizes:"(max-width: 680px) 50vw, (max-width: 1180px) 33vw, 16vw"}),l.jsx("div",{className:"category-card__overlay","aria-hidden":"true"}),l.jsxs("div",{className:"category-card__label-wrap",children:[l.jsx("h3",{className:"category-card__name",children:e.name}),l.jsxs("span",{className:"category-card__cta",children:["Shop now",l.jsx("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.5","aria-hidden":"true",children:l.jsx("path",{d:"M5 12h14M13 6l6 6-6 6"})})]})]})]})';
  const textOnlyCategory =
    'l.jsx("div",{className:"category-card__label-wrap category-card__label-wrap--text-only",children:[l.jsx("h3",{className:"category-card__name",children:e.name}),l.jsxs("span",{className:"category-card__cta",children:["Shop now",l.jsx("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.5","aria-hidden":"true",children:l.jsx("path",{d:"M5 12h14M13 6l6 6-6 6"})})]})]})';
  if (out.includes(categoryMedia)) {
    out = out.split(categoryMedia).join(`e.image&&e.image.trim()?${categoryMedia}:${textOnlyCategory}`);
  }

  return out;
}

/* ------------------------------------------------------------------- assets */

const SAMPLE_STATS =
  'stats:[{value:"16",label:"Curated essentials"},{value:"8",label:"Skincare categories"},{value:"Everyday",label:"Ritual-focused care"}]';

function escapeJs(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}


const SAMPLE_CAT_DESC =
  'Eight considered categories, each curated to help you build a routine that feels personal and effortless.';

const CONCERNS_EMPTY =
  'Aa=[' +
  [
    'dryness|Dryness',
    'uneven-tone|Uneven-looking tone',
    'dullness|Dullness',
    'excess-oil|Excess oil',
    'blemish-prone|Blemish-prone skin',
    'dehydrated-skin|Dehydrated skin',
  ]
    .map((row) => {
      const [slug, name] = row.split('|');
      return `{slug:"${slug}",name:"${name}",description:""}`;
    })
    .join(',') +
  ']';

function replaceArrayAfter(text: string, marker: string, literal: string): string {
  const i = text.indexOf(marker);
  if (i === -1) return text;
  let j = i + marker.length;
  let depth = 1;
  let quote: string | null = null;
  for (; j < text.length; j++) {
    const ch = text[j];
    if (quote) {
      if (ch === '\\') j++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    else if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) {
        return text.slice(0, i) + literal + text.slice(j + 1);
      }
    }
  }
  return text;
}

export function applySkinFacts(text: string, facts: SkinFacts): string {
  let out = text;

  const products = Math.max(0, facts.products | 0);
  const categories = facts.categories.filter((c) => c && c.name);
  const rebuilt = facts.blankCopy || (!products && !categories.length)
    ? 'stats:[]'
    : `stats:[{value:"${products}",label:"Curated essentials"},` +
      `{value:"${categories.length}",label:"Skincare categories"},` +
      '{value:"Everyday",label:"Ritual-focused care"}]';
  if (out.includes(SAMPLE_STATS)) out = out.split(SAMPLE_STATS).join(rebuilt);

  const tiles = categories.map(
    (c) => `{slug:"${escapeJs(c.slug)}",name:"${escapeJs(c.name)}",description:"",image:${JSON.stringify(c.image || '')}}`
  );
  out = replaceArrayAfter(out, '$n=[{slug:"cleansers"', `$n=[${tiles.join(',')}]`);

  // The footer's "Shop" column ships with the sample brand's categories, which
  // lead nowhere in a real store. List this store's own instead.
  const footer = [{ name: 'Shop All', href: '/shop' }, ...categories.map((c) => ({ name: c.name, href: `/category/${c.slug}` }))]
    .map((c) => `{label:"${escapeJs(c.name)}",href:"${escapeJs(c.href)}"}`);
  out = replaceArrayAfter(out, 'footerShop:[', `footerShop:[${footer.join(',')}]`);

  out = replaceArrayAfter(out, 'as=[{slug:"morning-ritual"', 'as=[]');

  const n = categories.length;
  out = out.split(SAMPLE_CAT_DESC).join(
    facts.blankCopy ? '' : `${n} considered ${n === 1 ? 'category' : 'categories'}, each curated to help you build a routine that feels personal and effortless.`
  );

  out = replaceArrayAfter(out, 'Aa=[{slug:"dryness"', CONCERNS_EMPTY);

  return out;
}

export async function skinFactsFor(
  store: Store,
  opts: { key?: string } = {}
): Promise<SkinFacts> {
  try {
    const [products, rows] = await Promise.all([
      fetchStoreProducts(store.id, { limit: 500, ...opts }),
      fetchStoreCategories(store.id, { limit: 100, ...opts }),
    ]);
    const imageFor = (name: string): string => {
      const match = products.find(
        (product) =>
          String(product.category || '').trim().toLowerCase() === name.toLowerCase() &&
          gallery(product).some((url) => /^(https:\/\/|\/)/i.test(url)),
      );
      return match ? gallery(match).find((url) => /^(https:\/\/|\/)/i.test(url)) || '' : '';
    };
    const named = rows
      .map((c) => ({ name: String(c.name || '').trim(), own: String(c.image_url || '').trim() }))
      .filter((c) => c.name)
      .map((c) => ({ name: c.name, slug: slugifyCategory(c.name), image: /^(https:\/\/|\/)/i.test(c.own) ? c.own : imageFor(c.name) }));
    const categories = named.length
      ? named
      : [...new Set(products.map((p) => (p.category || '').trim()).filter(Boolean))].map(
          (name) => ({ name, slug: slugifyCategory(name), image: imageFor(name) })
        );
    return { products: products.length, categories, blankCopy: isBlankCopyTheme(store.theme) };
  } catch {
    return { products: 0, categories: [], blankCopy: isBlankCopyTheme(store.theme) };
  }
}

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

function json(body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extra,
    },
  });
}

/** public/skin-layer/ holds this template's one additive stylesheet. */
const SKIN_LAYER: Record<string, string> = {
  '__layer/skin.css': 'skin.css',
  '__layer/skin-motion.css': 'skin-motion.css',
  '__layer/skin-motion.js': 'skin-motion.js',
};

/**
 * The approved master's entry imported only globals.css and never tokens.css,
 * so its built stylesheet uses 33 custom properties it never defines: the hero
 * heading's var(--text-hero) and var(--serif) resolve to nothing and the browser
 * paints it at 16px Times New Roman. The copied files stay byte-identical on
 * disk (port rule), so the token layer is appended in memory here, followed by
 * the reveal repair: the template hides every section behind .reveal{opacity:0}
 * until its IntersectionObserver fires, and sections mounted after that snapshot
 * never became visible. Both are the template's own values, restated in memory.
 */
export function repairSkinCss(text: string, themeRaw?: unknown): string {
  let out = text;
  if (!/--text-hero\s*:/.test(out)) out += `\n${SKIN_TOKEN_CSS}`;
  if (themeRaw !== undefined) out += skinPaletteCss(themeRaw);
  out += `\n${SKIN_REVEAL_CSS}\n${SKIN_HERO_CUTOUT_CSS}\n${SKIN_HERO_CARD_CSS}\n${SKIN_EDITORIAL_CSS}\n${heroDesktopCssFor(themeRaw)}`;
  return out;
}

async function readSkinAsset(
  env: WigEnv,
  rest: string,
  store: Store,
  origin: string,
  assetMount: string,
  bridgeUrl: string
): Promise<Response | null> {
  if (!rest || rest.includes('..') || rest.startsWith('/')) return null;

  const upstream = new Request(new URL(`/${SKIN_TREE}/${rest}`, origin).toString(), { method: 'GET' });
  const res = await env.ASSETS.fetch(upstream);
  if (!res.ok) return null;

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('cache-control', 'public, max-age=300');

  if (!TEXT_EXT.has(extOf(rest))) return new Response(res.body, { status: 200, headers });

  let text = rewriteTreeRefs(await res.text(), assetMount);
  text = text.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  if (extOf(rest) === '.css') text = repairSkinCss(text, store.theme);
  if (isBundle(rest)) {
    const svc = typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
    const previewRead = bridgeUrl.includes('/__db/preview');
    const facts = await skinFactsFor(store, previewRead && svc ? { key: svc } : {});
    text = applySkinBundle(text, store, bridgeUrl, facts);
  }
  headers.set('cache-control', 'no-store');
  return new Response(text, { status: 200, headers });
}

/* --------------------------------------------------------------------- data */

export function skinStoreRowFor(store: Store) {
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    tagline: store.tagline ?? null,
    whatsapp_number: store.whatsapp_number ?? null,
    currency: store.currency ?? null,
  };
}

export function skinProductRows(products: Product[], mount: string, assetMount: string): unknown[] {
  const rows = products.map((p) => ({
    ...p,
    image_url: repoint(p.image_url, mount, assetMount),
    images: Array.isArray((p as unknown as { images?: string[] }).images)
      ? ((p as unknown as { images: string[] }).images).map((u) => repoint(u, mount, assetMount))
      : (p as unknown as { images?: string[] }).images,
  }));
  return rows as unknown[];
}

function repoint(value: string | null | undefined, mount: string, assetMount: string): string | null {
  if (typeof value !== 'string') return value ?? null;
  if (mount === assetMount) return value;
  return value === mount || value.startsWith(`${mount}/`)
    ? assetMount + value.slice(mount.length)
    : value;
}

/* ------------------------------------------------------------------- routes */

export async function skinGrowthRoute(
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
  const mount = skinMountFor(slug);
  const preview =
    pathPreview || rest.startsWith('__db/preview/') || url.searchParams.get('preview') === '1';

  const svc = typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
  const auth = preview && svc ? { key: svc } : undefined;

  const lookup = async (): Promise<Store | null> => {
    let store = await fetchStoreBySlug(slug, auth);
    return store;
  };

  const layerFile = SKIN_LAYER[rest];
  if (layerFile) {
    const upstream = new Request(new URL(`/skin-layer/${layerFile}`, url.origin).toString(), {
      method: 'GET',
    });
    const res = await env.ASSETS.fetch(upstream);
    if (!res.ok) return notFound('The skin layer is not in this build.');
    const layerStore = await lookup();
    const isCss = layerFile.endsWith('.css');
    const body = await res.text();
    const content = isCss ? body + logoCss(layerStore?.logo_url) : body;
    return new Response(content, {
      status: 200,
      headers: {
        'content-type': isCss ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8',
        'cache-control': 'no-store',
        'x-anaxx-layer': 'skin-growth',
      },
    });
  }

  if (rest === '__layer/new.json') {
    /* Newness for this store only, decided server-side from the product's own
       created_at: the client never gets to call a product new on its own clock. */
    const store = await lookup();
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isSkinGrowthTenant(store)) return notFound('Store is not on the skincare growth template.');
    const rows = await fetchStoreProducts(store.id, auth);
    return json(
      { store: store.slug, window_hours: NEW_WINDOW_HOURS, products: newnessRows(rows) },
      { 'x-anaxx-layer': 'newness', 'x-anaxx-store': store.slug }
    );
  }

  const bridgeMatch = /^__db(?:\/preview)?\/rest\/v1\/(stores|store_products)$/.exec(rest);
  const isBridge = bridgeMatch !== null;

  if (!isBridge) {
    /* A template file. Identity is baked into the bundle, so the store resolves
       first: an unpublished store's script must never be served. */
    const store = await lookup();
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isSkinGrowthTenant(store)) return notFound('Store is not on the skincare growth template.');
    const assetMount = preview ? `${mount}/p` : mount;
    const bridgeUrl = `${url.origin}${mount}/__db${preview ? '/preview' : ''}`;
    const asset = await readSkinAsset(env, rest, store, url.origin, assetMount, bridgeUrl);
    return asset ?? notFound('No such template file.');
  }

  const store = await lookup();
  if (!store) return notFound('No such store.');
  if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
  if (!isSkinGrowthTenant(store)) return notFound('Store is not on the skincare growth template.');

  if (bridgeMatch![1] === 'stores') {
    const wanted = url.searchParams.get('slug');
    if (wanted && wanted.startsWith('eq.') && wanted.slice(3) !== store.slug) {
      return notFound('This bridge serves one store.');
    }
    return json([skinStoreRowFor(store)], {
      'x-anaxx-bridge': 'stores',
      'x-anaxx-store': store.slug,
    });
  }

  const assetMount = preview ? `${mount}/p` : mount;
  const products = skinProductRows(await fetchStoreProducts(store.id, auth), mount, assetMount);
  return json(products, { 'x-anaxx-bridge': 'products', 'x-anaxx-store': store.slug });
}

/** The store's page: the template's own index.html, repointed at its mount. */
export async function skinGrowthPageResponse(
  env: WigEnv,
  store: Store,
  origin: string,
  preview = false
): Promise<Response> {
  const mount = skinMountFor(store.slug);
  const assetMount = preview ? `${mount}/p` : mount;
  const res = await env.ASSETS.fetch(
    new Request(new URL(`/${SKIN_TREE}/index.html`, origin).toString(), { method: 'GET' })
  );
  if (!res.ok) {
    return new Response('The skincare growth template is not in this build.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  let html = rewriteTreeRefs(await res.text(), assetMount);
  html = html.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  html = storeTitle(html, store.name || 'Store');
  // The template's canonical and og:url still name the sample tenant's domain.
  // Every one of them becomes this store's own public page.
  html = html.split('https://aureum-skin.example.com').join(`${origin}${skinPublicPathFor(store.slug)}`);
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
  // The store's accent drives the browser chrome too, when it has one.
  const palette = skinPalette(store.theme);
  const chrome = palette.champagne || palette.accent;
  if (chrome) {
    html = html.replace(
      /(<meta\s+name\s*=\s*"theme-color"[^>]*?content\s*=\s*")[^"]*(")/i,
      `$1${chrome}$2`
    );
  }

  html = injectSkinLayer(html, assetMount);
  html = applyStoreChrome(html, store, `${assetMount}/favicon.svg`, `${assetMount}/__layer/new.json`, {
    wideHero: true,
  });
  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-anaxx-render': 'skin-growth-template',
      'x-anaxx-layer': 'skin-growth',
      'x-anaxx-store': store.slug,
    },
  });
}

/**
 * The template's one additive stylesheet, appended after its own: the mobile
 * cart control belongs in the dock alone, so the header trigger is hidden where
 * the dock shows. Nothing else is styled; the design stays the approved one.
 */
export function injectSkinLayer(html: string, mount: string): string {
  const link = `<link rel="stylesheet" href="${mount}/__layer/skin.css" />\n    <link rel="stylesheet" href="${mount}/__layer/skin-motion.css" />\n    <script defer src="${mount}/__layer/skin-motion.js"></script>`;
  /* Interior reading pages carry no dock and no floating WhatsApp button, so the
     copy is not covered. The flag is set from the served URL on first paint and
     kept in step with client-side navigation, which is what the template's
     router does between pages. */
  const marker = `<script>(function(){var INNER=/^\\/(about|our-story|our-philosophy|philosophy|contact|faq|faqs|privacy|terms|returns|delivery|policies|shipping|pages)(\\/|$)/;function set(){var parts=location.pathname.split('/s/');var rest=parts.length>1?('/'+parts[1].split('/').slice(1).join('/')):location.pathname;document.documentElement.setAttribute('data-ax-inner',INNER.test(rest)?'1':'0');}set();var p=history.pushState;history.pushState=function(){var r=p.apply(this,arguments);set();return r};var q=history.replaceState;history.replaceState=function(){var r=q.apply(this,arguments);set();return r};addEventListener('popstate',set);})();</script>`;
  return html.replace(/<\/head>/i, `    ${link}\n    ${marker}\n  </head>`);
}

/** Per-store CSS: a circular logo in the header when the store uploaded one, nothing otherwise. */
export function logoCss(logoUrl: string | null | undefined): string {
  const raw = typeof logoUrl === 'string' ? logoUrl.trim() : '';
  if (!/^https?:\/\//i.test(raw)) return '';
  if (/favicon|strand\.svg/i.test(raw)) return '';
  const safe = raw.replace(/["\\)]/g, '');
  return `\n/* uploaded store logo: circular, never a box, never stretched */\n` +
    `.brand{align-items:center}.brand::before,.header-brand::before{content:"";display:block;align-self:center;flex:none;width:34px;height:34px;border-radius:50%;background:#fff url("${safe}") center/cover no-repeat;margin-right:.55rem}\n` +
    `@media (min-width:900px){.brand::before,.header-brand::before{width:40px;height:40px}}\n`;
}
, EUR: '€', GBP: '£',
  };
  return symbols[currency] || currency;
}

export function skinCurrencyLocale(currencyRaw: string): string {
  const currency = (currencyRaw || 'NGN').trim().toUpperCase();
  const locales: Record<string, string> = {
    NGN: 'en-NG', KES: 'en-KE', GHS: 'en-GH', ZAR: 'en-ZA',
    AED: 'en-AE', SAR: 'en-SA', USD: 'en-US', EUR: 'en-IE', GBP: 'en-GB',
  };
  return locales[currency] || 'en';
}

export function applySkinBundle(
  text: string,
  store: Store,
  bridgeUrl: string,
  facts?: SkinFacts
): string {
  const number = digits(store.whatsapp_number);
  const currency = (store.currency || 'NGN').trim() || 'NGN';
  const palette = skinPalette(store.theme);
  const copy = parsePalette(store.theme);
  const configuredDisplayName = typeof copy.display_name === 'string' ? copy.display_name.trim().slice(0, 60) : '';
  const name = configuredDisplayName || (store.name || '').trim();
  const blankCopy = isBlankCopyTheme(store.theme);
  const supplied = (k: string): string => {
    const v = copy[`copy_${k}`] ?? copy[k];
    return typeof v === 'string' ? v.trim() : '';
  };

  let out = text;

  // 0. The skincare hero and decorative slots are independently configured. Product photography
  // belongs to the catalogue and must never be promoted into the hero slot.
  out = applyHeroImage(out, 'skin-growth', store.theme);
  out = applyDecorativeImages(out, 'skin-growth', store.theme);

  out = applySkinCartKey(out, store);

  // 1. sample copy literals
  for (const { sample, value } of skinCopyReplacements(store.theme)) {
    if (out.includes(sample)) out = out.split(sample).join(value);
  }

  // 2. sample brand name, in whatever literal is left (alt text, labels, seo)
  if (name) {
    const safe = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    out = out.split('AUREUM SKIN').join(safe);
    const wordmark = supplied('wordmark') || name;
    const wordmarkSafe = wordmark.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    out = out.split('AUREUM').join(wordmarkSafe);
    // The growth build also contains a Néria-specific signature and quote
    // attribution outside the config object. Replace those literals per store.
    out = out.split('The Néria Skin philosophy').join(blankCopy ? '' : `The ${wordmarkSafe} philosophy`);
    out = out.split('Néria').join(wordmarkSafe);
    out = out.split('Premium contemporary skincare').join(blankCopy ? '' : 'Skincare collection');
    // The hero's floating card is labelled with the sample's ritual name; a
    // real store either supplies its own label or gets its own name in it.
    const ritual = supplied('floatingLabel') || (blankCopy ? '' : `The ${wordmark} Ritual`);
    out = out.split('The Aureum Ritual').join(ritual.replace(/\\/g, '\\\\').replace(/"/g, '\\"'));
  }

  // 3. identity
  out = setConfigString(out, 'slug', store.slug);
  if (name) out = setConfigString(out, 'name', name);
  const wordmark = supplied('wordmark') || name;
  if (wordmark) out = setConfigString(out, 'wordmark', wordmark);
  out = setConfigString(out, 'wordmarkAccent', supplied('wordmarkAccent'));
  if (number) {
    out = setConfigString(out, 'whatsappNumber', number);
    out = setConfigString(out, 'whatsappDisplay', prettyNumber(number));
  }
  const note = supplied('whatsappNote');
  if (note) out = setConfigString(out, 'whatsappNote', note);
  out = setConfigString(out, 'currency', currency);
  out = setConfigString(out, 'currencySymbol', skinCurrencySymbol(currency));
  out = setConfigString(out, 'locale', skinCurrencyLocale(currency));
  const email = supplied('email');
  // The sample address/email/hours are another business's details. A store that
  // supplies none of them ships an empty value, never the sample's.
  out = setConfigString(out, 'email', email);
  out = setConfigString(out, 'recipientEmail', email);
  const address = supplied('address');
  out = setConfigString(out, 'address', address);
  const hours = supplied('hours');
  out = setConfigString(out, 'hours', hours);
  // Its canonical links point at the store's own public page.
  const siteUrl = supplied('siteUrl') || `${new URL(bridgeUrl).origin}${skinPublicPathFor(store.slug)}`;
  out = setConfigString(out, 'siteUrl', siteUrl);
  const longDescription = supplied('longDescription');
  if (longDescription) out = setConfigString(out, 'longDescription', longDescription);
  const seoTitle = supplied('seoTitle');
  if (seoTitle) out = setConfigString(out, 'defaultTitle', seoTitle);
  const seoDescription = supplied('seoDescription');
  if (seoDescription) out = setConfigString(out, 'defaultDescription', seoDescription);
  // The bag key needs no rewrite: the bundle builds it from `slug` (above), so
  // two skincare stores never share a bag.

  // 4. palette
  out = setPaletteTokens(out, palette);

  // 5. the data bridge
  out = out.replace('"https://YOUR-PROJECT.supabase.co"', js(bridgeUrl));
  out = out.replace('"YOUR_PUBLISHABLE_KEY"', js(BRIDGE_KEY));

  // 6. route table
  out = applySkinBasename(out, skinPublicPathFor(store.slug));

  // 7. the WhatsApp "is a number configured" guard, which the sample number is
  // compiled into as a comparison. Neutralise the comparison first so the
  // per-store rewrite below can never turn it into "this number is not itself".
  out = out.replace(/([=!]==)"2348000000000"/g, '$1""');
  out = out.split('"2348000000000"').join('""');

  // 8. no blank "Size:" line on a product that has no sizes configured
  out = fixBlankSizeLine(out);
  out = out.replace('r.push(`   Size: ${a.size}`)', 'a.size&&r.push(`   Size: ${a.size}`)');

  // 8. the sample brand's own trade figures and curated edits
  if (facts) out = applySkinFacts(out, facts);

  // A fresh store has no ingredient, delivery or policy copy yet. Remove the
  // template author's customer-facing setup notes rather than showing them as
  // public content. Functional form labels and shopping controls remain intact.
  if (blankCopy) {
    [
      'Full ingredient information for this product is supplied by the vendor and will be published here once approved.',
      'Delivery: To be confirmed',
      'Total: To be confirmed (including delivery)',
    ].forEach((sample) => { out = out.split(sample).join(''); });
    const setupNote = 'l.jsxs("p",{className:"form-hint",style:{marginTop:"16px",color:"var(--forest-soft)"},children:[l.jsx("strong",{children:"Note:"})," The WhatsApp number is currently set to a placeholder (",O.phoneDisplay,"). Update it in ",l.jsx("code",{children:"src/config/store-config.ts"})," before going live."]})';
    // It is the right-hand side of `!configured && …`, so something must remain.
    out = out.split(setupNote).join('null');
  }

  // The compiled renderer nests the category label inside its media wrapper.
  // Omitting only the <img> leaves an empty wrapper and overlay when no image
  // is configured. Replace the complete media node instead: image-backed cards
  // retain the original markup; text-only cards keep their label in a normal-flow
  // wrapper with dedicated styling, without an empty media container.
  const categoryMedia =
    'l.jsxs("div",{className:"category-card__media",children:[l.jsx("img",{src:e.image,alt:e.name,className:"category-card__img",loading:"lazy",sizes:"(max-width: 680px) 50vw, (max-width: 1180px) 33vw, 16vw"}),l.jsx("div",{className:"category-card__overlay","aria-hidden":"true"}),l.jsxs("div",{className:"category-card__label-wrap",children:[l.jsx("h3",{className:"category-card__name",children:e.name}),l.jsxs("span",{className:"category-card__cta",children:["Shop now",l.jsx("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.5","aria-hidden":"true",children:l.jsx("path",{d:"M5 12h14M13 6l6 6-6 6"})})]})]})]})';
  const textOnlyCategory =
    'l.jsx("div",{className:"category-card__label-wrap category-card__label-wrap--text-only",children:[l.jsx("h3",{className:"category-card__name",children:e.name}),l.jsxs("span",{className:"category-card__cta",children:["Shop now",l.jsx("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.5","aria-hidden":"true",children:l.jsx("path",{d:"M5 12h14M13 6l6 6-6 6"})})]})]})';
  if (out.includes(categoryMedia)) {
    out = out.split(categoryMedia).join(`e.image&&e.image.trim()?${categoryMedia}:${textOnlyCategory}`);
  }

  return out;
}

/* ------------------------------------------------------------------- assets */

const SAMPLE_STATS =
  'stats:[{value:"16",label:"Curated essentials"},{value:"8",label:"Skincare categories"},{value:"Everyday",label:"Ritual-focused care"}]';

function escapeJs(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}


const SAMPLE_CAT_DESC =
  'Eight considered categories, each curated to help you build a routine that feels personal and effortless.';

const CONCERNS_EMPTY =
  'Aa=[' +
  [
    'dryness|Dryness',
    'uneven-tone|Uneven-looking tone',
    'dullness|Dullness',
    'excess-oil|Excess oil',
    'blemish-prone|Blemish-prone skin',
    'dehydrated-skin|Dehydrated skin',
  ]
    .map((row) => {
      const [slug, name] = row.split('|');
      return `{slug:"${slug}",name:"${name}",description:""}`;
    })
    .join(',') +
  ']';

function replaceArrayAfter(text: string, marker: string, literal: string): string {
  const i = text.indexOf(marker);
  if (i === -1) return text;
  let j = i + marker.length;
  let depth = 1;
  let quote: string | null = null;
  for (; j < text.length; j++) {
    const ch = text[j];
    if (quote) {
      if (ch === '\\') j++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    else if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) {
        return text.slice(0, i) + literal + text.slice(j + 1);
      }
    }
  }
  return text;
}

export function applySkinFacts(text: string, facts: SkinFacts): string {
  let out = text;

  const products = Math.max(0, facts.products | 0);
  const categories = facts.categories.filter((c) => c && c.name);
  const rebuilt = facts.blankCopy || (!products && !categories.length)
    ? 'stats:[]'
    : `stats:[{value:"${products}",label:"Curated essentials"},` +
      `{value:"${categories.length}",label:"Skincare categories"},` +
      '{value:"Everyday",label:"Ritual-focused care"}]';
  if (out.includes(SAMPLE_STATS)) out = out.split(SAMPLE_STATS).join(rebuilt);

  const tiles = categories.map(
    (c) => `{slug:"${escapeJs(c.slug)}",name:"${escapeJs(c.name)}",description:"",image:${JSON.stringify(c.image || '')}}`
  );
  out = replaceArrayAfter(out, '$n=[{slug:"cleansers"', `$n=[${tiles.join(',')}]`);

  // The footer's "Shop" column ships with the sample brand's categories, which
  // lead nowhere in a real store. List this store's own instead.
  const footer = [{ name: 'Shop All', href: '/shop' }, ...categories.map((c) => ({ name: c.name, href: `/category/${c.slug}` }))]
    .map((c) => `{label:"${escapeJs(c.name)}",href:"${escapeJs(c.href)}"}`);
  out = replaceArrayAfter(out, 'footerShop:[', `footerShop:[${footer.join(',')}]`);

  out = replaceArrayAfter(out, 'as=[{slug:"morning-ritual"', 'as=[]');

  const n = categories.length;
  out = out.split(SAMPLE_CAT_DESC).join(
    facts.blankCopy ? '' : `${n} considered ${n === 1 ? 'category' : 'categories'}, each curated to help you build a routine that feels personal and effortless.`
  );

  out = replaceArrayAfter(out, 'Aa=[{slug:"dryness"', CONCERNS_EMPTY);

  return out;
}

export async function skinFactsFor(
  store: Store,
  opts: { key?: string } = {}
): Promise<SkinFacts> {
  try {
    const [products, rows] = await Promise.all([
      fetchStoreProducts(store.id, { limit: 500, ...opts }),
      fetchStoreCategories(store.id, { limit: 100, ...opts }),
    ]);
    const imageFor = (name: string): string => {
      const match = products.find(
        (product) =>
          String(product.category || '').trim().toLowerCase() === name.toLowerCase() &&
          gallery(product).some((url) => /^(https:\/\/|\/)/i.test(url)),
      );
      return match ? gallery(match).find((url) => /^(https:\/\/|\/)/i.test(url)) || '' : '';
    };
    const named = rows
      .map((c) => ({ name: String(c.name || '').trim(), own: String(c.image_url || '').trim() }))
      .filter((c) => c.name)
      .map((c) => ({ name: c.name, slug: slugifyCategory(c.name), image: /^(https:\/\/|\/)/i.test(c.own) ? c.own : imageFor(c.name) }));
    const categories = named.length
      ? named
      : [...new Set(products.map((p) => (p.category || '').trim()).filter(Boolean))].map(
          (name) => ({ name, slug: slugifyCategory(name), image: imageFor(name) })
        );
    return { products: products.length, categories, blankCopy: isBlankCopyTheme(store.theme) };
  } catch {
    return { products: 0, categories: [], blankCopy: isBlankCopyTheme(store.theme) };
  }
}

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

function json(body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extra,
    },
  });
}

/** public/skin-layer/ holds this template's one additive stylesheet. */
const SKIN_LAYER: Record<string, string> = {
  '__layer/skin.css': 'skin.css',
  '__layer/skin-motion.css': 'skin-motion.css',
  '__layer/skin-motion.js': 'skin-motion.js',
};

/**
 * The approved master's entry imported only globals.css and never tokens.css,
 * so its built stylesheet uses 33 custom properties it never defines: the hero
 * heading's var(--text-hero) and var(--serif) resolve to nothing and the browser
 * paints it at 16px Times New Roman. The copied files stay byte-identical on
 * disk (port rule), so the token layer is appended in memory here, followed by
 * the reveal repair: the template hides every section behind .reveal{opacity:0}
 * until its IntersectionObserver fires, and sections mounted after that snapshot
 * never became visible. Both are the template's own values, restated in memory.
 */
export function repairSkinCss(text: string, themeRaw?: unknown): string {
  let out = text;
  if (!/--text-hero\s*:/.test(out)) out += `\n${SKIN_TOKEN_CSS}`;
  if (themeRaw !== undefined) out += skinPaletteCss(themeRaw);
  out += `\n${SKIN_REVEAL_CSS}\n${SKIN_HERO_CUTOUT_CSS}\n${SKIN_HERO_CARD_CSS}\n${SKIN_EDITORIAL_CSS}\n${heroDesktopCssFor(themeRaw)}`;
  return out;
}

async function readSkinAsset(
  env: WigEnv,
  rest: string,
  store: Store,
  origin: string,
  assetMount: string,
  bridgeUrl: string
): Promise<Response | null> {
  if (!rest || rest.includes('..') || rest.startsWith('/')) return null;

  const upstream = new Request(new URL(`/${SKIN_TREE}/${rest}`, origin).toString(), { method: 'GET' });
  const res = await env.ASSETS.fetch(upstream);
  if (!res.ok) return null;

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('cache-control', 'public, max-age=300');

  if (!TEXT_EXT.has(extOf(rest))) return new Response(res.body, { status: 200, headers });

  let text = rewriteTreeRefs(await res.text(), assetMount);
  text = text.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  if (extOf(rest) === '.css') text = repairSkinCss(text, store.theme);
  if (isBundle(rest)) {
    const svc = typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
    const previewRead = bridgeUrl.includes('/__db/preview');
    const facts = await skinFactsFor(store, previewRead && svc ? { key: svc } : {});
    text = applySkinBundle(text, store, bridgeUrl, facts);
  }
  headers.set('cache-control', 'no-store');
  return new Response(text, { status: 200, headers });
}

/* --------------------------------------------------------------------- data */

export function skinStoreRowFor(store: Store) {
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    tagline: store.tagline ?? null,
    whatsapp_number: store.whatsapp_number ?? null,
    currency: store.currency ?? null,
  };
}

export function skinProductRows(products: Product[], mount: string, assetMount: string): unknown[] {
  const rows = products.map((p) => ({
    ...p,
    image_url: repoint(p.image_url, mount, assetMount),
    images: Array.isArray((p as unknown as { images?: string[] }).images)
      ? ((p as unknown as { images: string[] }).images).map((u) => repoint(u, mount, assetMount))
      : (p as unknown as { images?: string[] }).images,
  }));
  return rows as unknown[];
}

function repoint(value: string | null | undefined, mount: string, assetMount: string): string | null {
  if (typeof value !== 'string') return value ?? null;
  if (mount === assetMount) return value;
  return value === mount || value.startsWith(`${mount}/`)
    ? assetMount + value.slice(mount.length)
    : value;
}

/* ------------------------------------------------------------------- routes */

export async function skinGrowthRoute(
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
  const mount = skinMountFor(slug);
  const preview =
    pathPreview || rest.startsWith('__db/preview/') || url.searchParams.get('preview') === '1';

  const svc = typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
  const auth = preview && svc ? { key: svc } : undefined;

  const lookup = async (): Promise<Store | null> => {
    let store = await fetchStoreBySlug(slug, auth);
    return store;
  };

  const layerFile = SKIN_LAYER[rest];
  if (layerFile) {
    const upstream = new Request(new URL(`/skin-layer/${layerFile}`, url.origin).toString(), {
      method: 'GET',
    });
    const res = await env.ASSETS.fetch(upstream);
    if (!res.ok) return notFound('The skin layer is not in this build.');
    const layerStore = await lookup();
    const isCss = layerFile.endsWith('.css');
    const body = await res.text();
    const content = isCss ? body + logoCss(layerStore?.logo_url) : body;
    return new Response(content, {
      status: 200,
      headers: {
        'content-type': isCss ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8',
        'cache-control': 'no-store',
        'x-anaxx-layer': 'skin-growth',
      },
    });
  }

  if (rest === '__layer/new.json') {
    /* Newness for this store only, decided server-side from the product's own
       created_at: the client never gets to call a product new on its own clock. */
    const store = await lookup();
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isSkinGrowthTenant(store)) return notFound('Store is not on the skincare growth template.');
    const rows = await fetchStoreProducts(store.id, auth);
    return json(
      { store: store.slug, window_hours: NEW_WINDOW_HOURS, products: newnessRows(rows) },
      { 'x-anaxx-layer': 'newness', 'x-anaxx-store': store.slug }
    );
  }

  const bridgeMatch = /^__db(?:\/preview)?\/rest\/v1\/(stores|store_products)$/.exec(rest);
  const isBridge = bridgeMatch !== null;

  if (!isBridge) {
    /* A template file. Identity is baked into the bundle, so the store resolves
       first: an unpublished store's script must never be served. */
    const store = await lookup();
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isSkinGrowthTenant(store)) return notFound('Store is not on the skincare growth template.');
    const assetMount = preview ? `${mount}/p` : mount;
    const bridgeUrl = `${url.origin}${mount}/__db${preview ? '/preview' : ''}`;
    const asset = await readSkinAsset(env, rest, store, url.origin, assetMount, bridgeUrl);
    return asset ?? notFound('No such template file.');
  }

  const store = await lookup();
  if (!store) return notFound('No such store.');
  if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
  if (!isSkinGrowthTenant(store)) return notFound('Store is not on the skincare growth template.');

  if (bridgeMatch![1] === 'stores') {
    const wanted = url.searchParams.get('slug');
    if (wanted && wanted.startsWith('eq.') && wanted.slice(3) !== store.slug) {
      return notFound('This bridge serves one store.');
    }
    return json([skinStoreRowFor(store)], {
      'x-anaxx-bridge': 'stores',
      'x-anaxx-store': store.slug,
    });
  }

  const assetMount = preview ? `${mount}/p` : mount;
  const products = skinProductRows(await fetchStoreProducts(store.id, auth), mount, assetMount);
  return json(products, { 'x-anaxx-bridge': 'products', 'x-anaxx-store': store.slug });
}

/** The store's page: the template's own index.html, repointed at its mount. */
export async function skinGrowthPageResponse(
  env: WigEnv,
  store: Store,
  origin: string,
  preview = false
): Promise<Response> {
  const mount = skinMountFor(store.slug);
  const assetMount = preview ? `${mount}/p` : mount;
  const res = await env.ASSETS.fetch(
    new Request(new URL(`/${SKIN_TREE}/index.html`, origin).toString(), { method: 'GET' })
  );
  if (!res.ok) {
    return new Response('The skincare growth template is not in this build.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  let html = rewriteTreeRefs(await res.text(), assetMount);
  html = html.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  html = storeTitle(html, store.name || 'Store');
  // The template's canonical and og:url still name the sample tenant's domain.
  // Every one of them becomes this store's own public page.
  html = html.split('https://aureum-skin.example.com').join(`${origin}${skinPublicPathFor(store.slug)}`);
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
  // The store's accent drives the browser chrome too, when it has one.
  const palette = skinPalette(store.theme);
  const chrome = palette.champagne || palette.accent;
  if (chrome) {
    html = html.replace(
      /(<meta\s+name\s*=\s*"theme-color"[^>]*?content\s*=\s*")[^"]*(")/i,
      `$1${chrome}$2`
    );
  }

  html = injectSkinLayer(html, assetMount);
  html = applyStoreChrome(html, store, `${assetMount}/favicon.svg`, `${assetMount}/__layer/new.json`, {
    wideHero: true,
  });
  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-anaxx-render': 'skin-growth-template',
      'x-anaxx-layer': 'skin-growth',
      'x-anaxx-store': store.slug,
    },
  });
}

/**
 * The template's one additive stylesheet, appended after its own: the mobile
 * cart control belongs in the dock alone, so the header trigger is hidden where
 * the dock shows. Nothing else is styled; the design stays the approved one.
 */
export function injectSkinLayer(html: string, mount: string): string {
  const link = `<link rel="stylesheet" href="${mount}/__layer/skin.css" />\n    <link rel="stylesheet" href="${mount}/__layer/skin-motion.css" />\n    <script defer src="${mount}/__layer/skin-motion.js"></script>`;
  /* Interior reading pages carry no dock and no floating WhatsApp button, so the
     copy is not covered. The flag is set from the served URL on first paint and
     kept in step with client-side navigation, which is what the template's
     router does between pages. */
  const marker = `<script>(function(){var INNER=/^\\/(about|our-story|our-philosophy|philosophy|contact|faq|faqs|privacy|terms|returns|delivery|policies|shipping|pages)(\\/|$)/;function set(){var parts=location.pathname.split('/s/');var rest=parts.length>1?('/'+parts[1].split('/').slice(1).join('/')):location.pathname;document.documentElement.setAttribute('data-ax-inner',INNER.test(rest)?'1':'0');}set();var p=history.pushState;history.pushState=function(){var r=p.apply(this,arguments);set();return r};var q=history.replaceState;history.replaceState=function(){var r=q.apply(this,arguments);set();return r};addEventListener('popstate',set);})();</script>`;
  return html.replace(/<\/head>/i, `    ${link}\n    ${marker}\n  </head>`);
}

/** Per-store CSS: a circular logo in the header when the store uploaded one, nothing otherwise. */
export function logoCss(logoUrl: string | null | undefined): string {
  const raw = typeof logoUrl === 'string' ? logoUrl.trim() : '';
  if (!/^https?:\/\//i.test(raw)) return '';
  if (/favicon|strand\.svg/i.test(raw)) return '';
  const safe = raw.replace(/["\\)]/g, '');
  return `\n/* uploaded store logo: circular, never a box, never stretched */\n` +
    `.brand{align-items:center}.brand::before,.header-brand::before{content:"";display:block;align-self:center;flex:none;width:34px;height:34px;border-radius:50%;background:#fff url("${safe}") center/cover no-repeat;margin-right:.55rem}\n` +
    `@media (min-width:900px){.brand::before,.header-brand::before{width:40px;height:40px}}\n`;
}
, EUR: '€', GBP: '£',
  };
  return symbols[currency] || currency;
}

export function skinCurrencyLocale(currencyRaw: string): string {
  const currency = (currencyRaw || 'NGN').trim().toUpperCase();
  const locales: Record<string, string> = {
    NGN: 'en-NG', KES: 'en-KE', GHS: 'en-GH', ZAR: 'en-ZA',
    AED: 'en-AE', SAR: 'en-SA', USD: 'en-US', EUR: 'en-IE', GBP: 'en-GB',
  };
  return locales[currency] || 'en';
}

export function applySkinBundle(
  text: string,
  store: Store,
  bridgeUrl: string,
  facts?: SkinFacts
): string {
  const number = digits(store.whatsapp_number);
  const currency = (store.currency || 'NGN').trim() || 'NGN';
  const palette = skinPalette(store.theme);
  const copy = parsePalette(store.theme);
  const configuredDisplayName = typeof copy.display_name === 'string' ? copy.display_name.trim().slice(0, 60) : '';
  const name = configuredDisplayName || (store.name || '').trim();
  const blankCopy = isBlankCopyTheme(store.theme);
  const supplied = (k: string): string => {
    const v = copy[`copy_${k}`] ?? copy[k];
    return typeof v === 'string' ? v.trim() : '';
  };

  let out = text;

  // 0. The skincare hero and decorative slots are independently configured. Product photography
  // belongs to the catalogue and must never be promoted into the hero slot.
  out = applyHeroImage(out, 'skin-growth', store.theme);
  out = applyDecorativeImages(out, 'skin-growth', store.theme);

  out = applySkinCartKey(out, store);

  // 1. sample copy literals
  for (const { sample, value } of skinCopyReplacements(store.theme)) {
    if (out.includes(sample)) out = out.split(sample).join(value);
  }

  // 2. sample brand name, in whatever literal is left (alt text, labels, seo)
  if (name) {
    const safe = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    out = out.split('AUREUM SKIN').join(safe);
    const wordmark = supplied('wordmark') || name;
    const wordmarkSafe = wordmark.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    out = out.split('AUREUM').join(wordmarkSafe);
    // The growth build also contains a Néria-specific signature and quote
    // attribution outside the config object. Replace those literals per store.
    out = out.split('The Néria Skin philosophy').join(blankCopy ? '' : `The ${wordmarkSafe} philosophy`);
    out = out.split('Néria').join(wordmarkSafe);
    out = out.split('Premium contemporary skincare').join(blankCopy ? '' : 'Skincare collection');
    // The hero's floating card is labelled with the sample's ritual name; a
    // real store either supplies its own label or gets its own name in it.
    const ritual = supplied('floatingLabel') || (blankCopy ? '' : `The ${wordmark} Ritual`);
    out = out.split('The Aureum Ritual').join(ritual.replace(/\\/g, '\\\\').replace(/"/g, '\\"'));
  }

  // 3. identity
  out = setConfigString(out, 'slug', store.slug);
  if (name) out = setConfigString(out, 'name', name);
  const wordmark = supplied('wordmark') || name;
  if (wordmark) out = setConfigString(out, 'wordmark', wordmark);
  out = setConfigString(out, 'wordmarkAccent', supplied('wordmarkAccent'));
  if (number) {
    out = setConfigString(out, 'whatsappNumber', number);
    out = setConfigString(out, 'whatsappDisplay', prettyNumber(number));
  }
  const note = supplied('whatsappNote');
  if (note) out = setConfigString(out, 'whatsappNote', note);
  out = setConfigString(out, 'currency', currency);
  out = setConfigString(out, 'currencySymbol', currency === 'NGN' ? '\u20a6' : `$${''}`);
  out = setConfigString(out, 'locale', currency === 'NGN' ? 'en-NG' : 'en');
  const email = supplied('email');
  // The sample address/email/hours are another business's details. A store that
  // supplies none of them ships an empty value, never the sample's.
  out = setConfigString(out, 'email', email);
  out = setConfigString(out, 'recipientEmail', email);
  const address = supplied('address');
  out = setConfigString(out, 'address', address);
  const hours = supplied('hours');
  out = setConfigString(out, 'hours', hours);
  // Its canonical links point at the store's own public page.
  const siteUrl = supplied('siteUrl') || `${new URL(bridgeUrl).origin}${skinPublicPathFor(store.slug)}`;
  out = setConfigString(out, 'siteUrl', siteUrl);
  const longDescription = supplied('longDescription');
  if (longDescription) out = setConfigString(out, 'longDescription', longDescription);
  const seoTitle = supplied('seoTitle');
  if (seoTitle) out = setConfigString(out, 'defaultTitle', seoTitle);
  const seoDescription = supplied('seoDescription');
  if (seoDescription) out = setConfigString(out, 'defaultDescription', seoDescription);
  // The bag key needs no rewrite: the bundle builds it from `slug` (above), so
  // two skincare stores never share a bag.

  // 4. palette
  out = setPaletteTokens(out, palette);

  // 5. the data bridge
  out = out.replace('"https://YOUR-PROJECT.supabase.co"', js(bridgeUrl));
  out = out.replace('"YOUR_PUBLISHABLE_KEY"', js(BRIDGE_KEY));

  // 6. route table
  out = applySkinBasename(out, skinPublicPathFor(store.slug));

  // 7. the WhatsApp "is a number configured" guard, which the sample number is
  // compiled into as a comparison. Neutralise the comparison first so the
  // per-store rewrite below can never turn it into "this number is not itself".
  out = out.replace(/([=!]==)"2348000000000"/g, '$1""');
  out = out.split('"2348000000000"').join('""');

  // 8. no blank "Size:" line on a product that has no sizes configured
  out = fixBlankSizeLine(out);
  out = out.replace('r.push(`   Size: ${a.size}`)', 'a.size&&r.push(`   Size: ${a.size}`)');

  // 8. the sample brand's own trade figures and curated edits
  if (facts) out = applySkinFacts(out, facts);

  // A fresh store has no ingredient, delivery or policy copy yet. Remove the
  // template author's customer-facing setup notes rather than showing them as
  // public content. Functional form labels and shopping controls remain intact.
  if (blankCopy) {
    [
      'Full ingredient information for this product is supplied by the vendor and will be published here once approved.',
      'Delivery: To be confirmed',
      'Total: To be confirmed (including delivery)',
    ].forEach((sample) => { out = out.split(sample).join(''); });
    const setupNote = 'l.jsxs("p",{className:"form-hint",style:{marginTop:"16px",color:"var(--forest-soft)"},children:[l.jsx("strong",{children:"Note:"})," The WhatsApp number is currently set to a placeholder (",O.phoneDisplay,"). Update it in ",l.jsx("code",{children:"src/config/store-config.ts"})," before going live."]})';
    // It is the right-hand side of `!configured && …`, so something must remain.
    out = out.split(setupNote).join('null');
  }

  // The compiled renderer nests the category label inside its media wrapper.
  // Omitting only the <img> leaves an empty wrapper and overlay when no image
  // is configured. Replace the complete media node instead: image-backed cards
  // retain the original markup; text-only cards keep their label in a normal-flow
  // wrapper with dedicated styling, without an empty media container.
  const categoryMedia =
    'l.jsxs("div",{className:"category-card__media",children:[l.jsx("img",{src:e.image,alt:e.name,className:"category-card__img",loading:"lazy",sizes:"(max-width: 680px) 50vw, (max-width: 1180px) 33vw, 16vw"}),l.jsx("div",{className:"category-card__overlay","aria-hidden":"true"}),l.jsxs("div",{className:"category-card__label-wrap",children:[l.jsx("h3",{className:"category-card__name",children:e.name}),l.jsxs("span",{className:"category-card__cta",children:["Shop now",l.jsx("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.5","aria-hidden":"true",children:l.jsx("path",{d:"M5 12h14M13 6l6 6-6 6"})})]})]})]})';
  const textOnlyCategory =
    'l.jsx("div",{className:"category-card__label-wrap category-card__label-wrap--text-only",children:[l.jsx("h3",{className:"category-card__name",children:e.name}),l.jsxs("span",{className:"category-card__cta",children:["Shop now",l.jsx("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.5","aria-hidden":"true",children:l.jsx("path",{d:"M5 12h14M13 6l6 6-6 6"})})]})]})';
  if (out.includes(categoryMedia)) {
    out = out.split(categoryMedia).join(`e.image&&e.image.trim()?${categoryMedia}:${textOnlyCategory}`);
  }

  return out;
}

/* ------------------------------------------------------------------- assets */

const SAMPLE_STATS =
  'stats:[{value:"16",label:"Curated essentials"},{value:"8",label:"Skincare categories"},{value:"Everyday",label:"Ritual-focused care"}]';

function escapeJs(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}


const SAMPLE_CAT_DESC =
  'Eight considered categories, each curated to help you build a routine that feels personal and effortless.';

const CONCERNS_EMPTY =
  'Aa=[' +
  [
    'dryness|Dryness',
    'uneven-tone|Uneven-looking tone',
    'dullness|Dullness',
    'excess-oil|Excess oil',
    'blemish-prone|Blemish-prone skin',
    'dehydrated-skin|Dehydrated skin',
  ]
    .map((row) => {
      const [slug, name] = row.split('|');
      return `{slug:"${slug}",name:"${name}",description:""}`;
    })
    .join(',') +
  ']';

function replaceArrayAfter(text: string, marker: string, literal: string): string {
  const i = text.indexOf(marker);
  if (i === -1) return text;
  let j = i + marker.length;
  let depth = 1;
  let quote: string | null = null;
  for (; j < text.length; j++) {
    const ch = text[j];
    if (quote) {
      if (ch === '\\') j++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    else if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) {
        return text.slice(0, i) + literal + text.slice(j + 1);
      }
    }
  }
  return text;
}

export function applySkinFacts(text: string, facts: SkinFacts): string {
  let out = text;

  const products = Math.max(0, facts.products | 0);
  const categories = facts.categories.filter((c) => c && c.name);
  const rebuilt = facts.blankCopy || (!products && !categories.length)
    ? 'stats:[]'
    : `stats:[{value:"${products}",label:"Curated essentials"},` +
      `{value:"${categories.length}",label:"Skincare categories"},` +
      '{value:"Everyday",label:"Ritual-focused care"}]';
  if (out.includes(SAMPLE_STATS)) out = out.split(SAMPLE_STATS).join(rebuilt);

  const tiles = categories.map(
    (c) => `{slug:"${escapeJs(c.slug)}",name:"${escapeJs(c.name)}",description:"",image:${JSON.stringify(c.image || '')}}`
  );
  out = replaceArrayAfter(out, '$n=[{slug:"cleansers"', `$n=[${tiles.join(',')}]`);

  // The footer's "Shop" column ships with the sample brand's categories, which
  // lead nowhere in a real store. List this store's own instead.
  const footer = [{ name: 'Shop All', href: '/shop' }, ...categories.map((c) => ({ name: c.name, href: `/category/${c.slug}` }))]
    .map((c) => `{label:"${escapeJs(c.name)}",href:"${escapeJs(c.href)}"}`);
  out = replaceArrayAfter(out, 'footerShop:[', `footerShop:[${footer.join(',')}]`);

  out = replaceArrayAfter(out, 'as=[{slug:"morning-ritual"', 'as=[]');

  const n = categories.length;
  out = out.split(SAMPLE_CAT_DESC).join(
    facts.blankCopy ? '' : `${n} considered ${n === 1 ? 'category' : 'categories'}, each curated to help you build a routine that feels personal and effortless.`
  );

  out = replaceArrayAfter(out, 'Aa=[{slug:"dryness"', CONCERNS_EMPTY);

  return out;
}

export async function skinFactsFor(
  store: Store,
  opts: { key?: string } = {}
): Promise<SkinFacts> {
  try {
    const [products, rows] = await Promise.all([
      fetchStoreProducts(store.id, { limit: 500, ...opts }),
      fetchStoreCategories(store.id, { limit: 100, ...opts }),
    ]);
    const imageFor = (name: string): string => {
      const match = products.find(
        (product) =>
          String(product.category || '').trim().toLowerCase() === name.toLowerCase() &&
          gallery(product).some((url) => /^(https:\/\/|\/)/i.test(url)),
      );
      return match ? gallery(match).find((url) => /^(https:\/\/|\/)/i.test(url)) || '' : '';
    };
    const named = rows
      .map((c) => ({ name: String(c.name || '').trim(), own: String(c.image_url || '').trim() }))
      .filter((c) => c.name)
      .map((c) => ({ name: c.name, slug: slugifyCategory(c.name), image: /^(https:\/\/|\/)/i.test(c.own) ? c.own : imageFor(c.name) }));
    const categories = named.length
      ? named
      : [...new Set(products.map((p) => (p.category || '').trim()).filter(Boolean))].map(
          (name) => ({ name, slug: slugifyCategory(name), image: imageFor(name) })
        );
    return { products: products.length, categories, blankCopy: isBlankCopyTheme(store.theme) };
  } catch {
    return { products: 0, categories: [], blankCopy: isBlankCopyTheme(store.theme) };
  }
}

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

function json(body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extra,
    },
  });
}

/** public/skin-layer/ holds this template's one additive stylesheet. */
const SKIN_LAYER: Record<string, string> = {
  '__layer/skin.css': 'skin.css',
  '__layer/skin-motion.css': 'skin-motion.css',
  '__layer/skin-motion.js': 'skin-motion.js',
};

/**
 * The approved master's entry imported only globals.css and never tokens.css,
 * so its built stylesheet uses 33 custom properties it never defines: the hero
 * heading's var(--text-hero) and var(--serif) resolve to nothing and the browser
 * paints it at 16px Times New Roman. The copied files stay byte-identical on
 * disk (port rule), so the token layer is appended in memory here, followed by
 * the reveal repair: the template hides every section behind .reveal{opacity:0}
 * until its IntersectionObserver fires, and sections mounted after that snapshot
 * never became visible. Both are the template's own values, restated in memory.
 */
export function repairSkinCss(text: string, themeRaw?: unknown): string {
  let out = text;
  if (!/--text-hero\s*:/.test(out)) out += `\n${SKIN_TOKEN_CSS}`;
  if (themeRaw !== undefined) out += skinPaletteCss(themeRaw);
  out += `\n${SKIN_REVEAL_CSS}\n${SKIN_HERO_CUTOUT_CSS}\n${SKIN_HERO_CARD_CSS}\n${SKIN_EDITORIAL_CSS}\n${heroDesktopCssFor(themeRaw)}`;
  return out;
}

async function readSkinAsset(
  env: WigEnv,
  rest: string,
  store: Store,
  origin: string,
  assetMount: string,
  bridgeUrl: string
): Promise<Response | null> {
  if (!rest || rest.includes('..') || rest.startsWith('/')) return null;

  const upstream = new Request(new URL(`/${SKIN_TREE}/${rest}`, origin).toString(), { method: 'GET' });
  const res = await env.ASSETS.fetch(upstream);
  if (!res.ok) return null;

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('cache-control', 'public, max-age=300');

  if (!TEXT_EXT.has(extOf(rest))) return new Response(res.body, { status: 200, headers });

  let text = rewriteTreeRefs(await res.text(), assetMount);
  text = text.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  if (extOf(rest) === '.css') text = repairSkinCss(text, store.theme);
  if (isBundle(rest)) {
    const svc = typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
    const previewRead = bridgeUrl.includes('/__db/preview');
    const facts = await skinFactsFor(store, previewRead && svc ? { key: svc } : {});
    text = applySkinBundle(text, store, bridgeUrl, facts);
  }
  headers.set('cache-control', 'no-store');
  return new Response(text, { status: 200, headers });
}

/* --------------------------------------------------------------------- data */

export function skinStoreRowFor(store: Store) {
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    tagline: store.tagline ?? null,
    whatsapp_number: store.whatsapp_number ?? null,
    currency: store.currency ?? null,
  };
}

export function skinProductRows(products: Product[], mount: string, assetMount: string): unknown[] {
  const rows = products.map((p) => ({
    ...p,
    image_url: repoint(p.image_url, mount, assetMount),
    images: Array.isArray((p as unknown as { images?: string[] }).images)
      ? ((p as unknown as { images: string[] }).images).map((u) => repoint(u, mount, assetMount))
      : (p as unknown as { images?: string[] }).images,
  }));
  return rows as unknown[];
}

function repoint(value: string | null | undefined, mount: string, assetMount: string): string | null {
  if (typeof value !== 'string') return value ?? null;
  if (mount === assetMount) return value;
  return value === mount || value.startsWith(`${mount}/`)
    ? assetMount + value.slice(mount.length)
    : value;
}

/* ------------------------------------------------------------------- routes */

export async function skinGrowthRoute(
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
  const mount = skinMountFor(slug);
  const preview =
    pathPreview || rest.startsWith('__db/preview/') || url.searchParams.get('preview') === '1';

  const svc = typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
  const auth = preview && svc ? { key: svc } : undefined;

  const lookup = async (): Promise<Store | null> => {
    let store = await fetchStoreBySlug(slug, auth);
    return store;
  };

  const layerFile = SKIN_LAYER[rest];
  if (layerFile) {
    const upstream = new Request(new URL(`/skin-layer/${layerFile}`, url.origin).toString(), {
      method: 'GET',
    });
    const res = await env.ASSETS.fetch(upstream);
    if (!res.ok) return notFound('The skin layer is not in this build.');
    const layerStore = await lookup();
    const isCss = layerFile.endsWith('.css');
    const body = await res.text();
    const content = isCss ? body + logoCss(layerStore?.logo_url) : body;
    return new Response(content, {
      status: 200,
      headers: {
        'content-type': isCss ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8',
        'cache-control': 'no-store',
        'x-anaxx-layer': 'skin-growth',
      },
    });
  }

  if (rest === '__layer/new.json') {
    /* Newness for this store only, decided server-side from the product's own
       created_at: the client never gets to call a product new on its own clock. */
    const store = await lookup();
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isSkinGrowthTenant(store)) return notFound('Store is not on the skincare growth template.');
    const rows = await fetchStoreProducts(store.id, auth);
    return json(
      { store: store.slug, window_hours: NEW_WINDOW_HOURS, products: newnessRows(rows) },
      { 'x-anaxx-layer': 'newness', 'x-anaxx-store': store.slug }
    );
  }

  const bridgeMatch = /^__db(?:\/preview)?\/rest\/v1\/(stores|store_products)$/.exec(rest);
  const isBridge = bridgeMatch !== null;

  if (!isBridge) {
    /* A template file. Identity is baked into the bundle, so the store resolves
       first: an unpublished store's script must never be served. */
    const store = await lookup();
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isSkinGrowthTenant(store)) return notFound('Store is not on the skincare growth template.');
    const assetMount = preview ? `${mount}/p` : mount;
    const bridgeUrl = `${url.origin}${mount}/__db${preview ? '/preview' : ''}`;
    const asset = await readSkinAsset(env, rest, store, url.origin, assetMount, bridgeUrl);
    return asset ?? notFound('No such template file.');
  }

  const store = await lookup();
  if (!store) return notFound('No such store.');
  if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
  if (!isSkinGrowthTenant(store)) return notFound('Store is not on the skincare growth template.');

  if (bridgeMatch![1] === 'stores') {
    const wanted = url.searchParams.get('slug');
    if (wanted && wanted.startsWith('eq.') && wanted.slice(3) !== store.slug) {
      return notFound('This bridge serves one store.');
    }
    return json([skinStoreRowFor(store)], {
      'x-anaxx-bridge': 'stores',
      'x-anaxx-store': store.slug,
    });
  }

  const assetMount = preview ? `${mount}/p` : mount;
  const products = skinProductRows(await fetchStoreProducts(store.id, auth), mount, assetMount);
  return json(products, { 'x-anaxx-bridge': 'products', 'x-anaxx-store': store.slug });
}

/** The store's page: the template's own index.html, repointed at its mount. */
export async function skinGrowthPageResponse(
  env: WigEnv,
  store: Store,
  origin: string,
  preview = false
): Promise<Response> {
  const mount = skinMountFor(store.slug);
  const assetMount = preview ? `${mount}/p` : mount;
  const res = await env.ASSETS.fetch(
    new Request(new URL(`/${SKIN_TREE}/index.html`, origin).toString(), { method: 'GET' })
  );
  if (!res.ok) {
    return new Response('The skincare growth template is not in this build.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  let html = rewriteTreeRefs(await res.text(), assetMount);
  html = html.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  html = storeTitle(html, store.name || 'Store');
  // The template's canonical and og:url still name the sample tenant's domain.
  // Every one of them becomes this store's own public page.
  html = html.split('https://aureum-skin.example.com').join(`${origin}${skinPublicPathFor(store.slug)}`);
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
  // The store's accent drives the browser chrome too, when it has one.
  const palette = skinPalette(store.theme);
  const chrome = palette.champagne || palette.accent;
  if (chrome) {
    html = html.replace(
      /(<meta\s+name\s*=\s*"theme-color"[^>]*?content\s*=\s*")[^"]*(")/i,
      `$1${chrome}$2`
    );
  }

  html = injectSkinLayer(html, assetMount);
  html = applyStoreChrome(html, store, `${assetMount}/favicon.svg`, `${assetMount}/__layer/new.json`, {
    wideHero: true,
  });
  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-anaxx-render': 'skin-growth-template',
      'x-anaxx-layer': 'skin-growth',
      'x-anaxx-store': store.slug,
    },
  });
}

/**
 * The template's one additive stylesheet, appended after its own: the mobile
 * cart control belongs in the dock alone, so the header trigger is hidden where
 * the dock shows. Nothing else is styled; the design stays the approved one.
 */
export function injectSkinLayer(html: string, mount: string): string {
  const link = `<link rel="stylesheet" href="${mount}/__layer/skin.css" />\n    <link rel="stylesheet" href="${mount}/__layer/skin-motion.css" />\n    <script defer src="${mount}/__layer/skin-motion.js"></script>`;
  /* Interior reading pages carry no dock and no floating WhatsApp button, so the
     copy is not covered. The flag is set from the served URL on first paint and
     kept in step with client-side navigation, which is what the template's
     router does between pages. */
  const marker = `<script>(function(){var INNER=/^\\/(about|our-story|our-philosophy|philosophy|contact|faq|faqs|privacy|terms|returns|delivery|policies|shipping|pages)(\\/|$)/;function set(){var parts=location.pathname.split('/s/');var rest=parts.length>1?('/'+parts[1].split('/').slice(1).join('/')):location.pathname;document.documentElement.setAttribute('data-ax-inner',INNER.test(rest)?'1':'0');}set();var p=history.pushState;history.pushState=function(){var r=p.apply(this,arguments);set();return r};var q=history.replaceState;history.replaceState=function(){var r=q.apply(this,arguments);set();return r};addEventListener('popstate',set);})();</script>`;
  return html.replace(/<\/head>/i, `    ${link}\n    ${marker}\n  </head>`);
}

/** Per-store CSS: a circular logo in the header when the store uploaded one, nothing otherwise. */
export function logoCss(logoUrl: string | null | undefined): string {
  const raw = typeof logoUrl === 'string' ? logoUrl.trim() : '';
  if (!/^https?:\/\//i.test(raw)) return '';
  if (/favicon|strand\.svg/i.test(raw)) return '';
  const safe = raw.replace(/["\\)]/g, '');
  return `\n/* uploaded store logo: circular, never a box, never stretched */\n` +
    `.brand{align-items:center}.brand::before,.header-brand::before{content:"";display:block;align-self:center;flex:none;width:34px;height:34px;border-radius:50%;background:#fff url("${safe}") center/cover no-repeat;margin-right:.55rem}\n` +
    `@media (min-width:900px){.brand::before,.header-brand::before{width:40px;height:40px}}\n`;
}
