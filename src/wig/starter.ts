/**
 * Serves the approved ANAXX Wig STARTER template, file for file.
 *
 * Same contract as src/wig/serve.ts (read that first: this module is its
 * sibling and borrows its exact substitutions, never replaces them), with three
 * differences that belong to this template:
 *
 *   1. the tree is public/wig-starter/, copied verbatim from the template's own
 *      build output (MANIFEST.json carries the sha256 of every file),
 *   2. this template is a compiled React app, not a set of plain scripts, so
 *      its per-store seam is its own config file: /assets/js/store-config.js is
 *      GENERATED per store here (the template loads it before the bundle and
 *      documents it as "the only file that changes between stores"),
 *   3. it fetches its catalogue itself, from `${supabaseUrl}/rest/v1/...`. That
 *      URL is pointed at this runtime (the __db bridge below) so a draft store
 *      can be previewed with ?preview=1 and no database credential ever
 *      reaches the browser.
 *
 * What this module is not allowed to do: write HTML, write CSS, edit the copied
 * files on disk, or invent a section. Every substitution below is in memory, on
 * the way out; the bytes on disk and their sha256 stay identical.
 *
 * Paths
 * -----
 * A store lives at /s/<slug> on the shared runtime, so this template is mounted
 * at /tpl-starter/<slug> (its own namespace; the growth template keeps /tpl/).
 * The template's own root-absolute references ("/assets/...", "/fonts/...",
 * "/images/...", "/favicon.svg") are repointed at the mount by rewriteTreeRefs
 * (shared with the growth module) plus the favicon, in memory only.
 */

import { fetchStoreBySlug, fetchStoreCategories, fetchStoreProducts } from '../lib/api';
import { storeGate } from '../lib/gate';
import { isWigStarter, parsePalette, resolveTier } from '../lib/theme';
import { normaliseWhatsAppNumber } from '../lib/whatsapp';
import type { Product, Store, StoreCategory } from '../lib/types';
import { injectLayer, rewriteTreeRefs, storeTitle, type WigEnv } from './serve';
import { applyStarterCopy, clearStarterDemoImages, starterCopyFor } from './starter-copy';
import { applyHeroImage } from './hero-image';
import { applyStoreChrome, NEW_WINDOW_HOURS, newnessRows, isNewWithin } from './store-chrome';
import { applyStarterLean } from './starter-lean';
import { paletteLayerCss } from './palette';
import { isNoImageAsset, noImageResponse, placeholderSrc } from './no-image';

/** Directory inside dist/ holding the copied starter template. */
export const STARTER_TREE = 'wig-starter';

/** The mount namespace. Deliberately distinct from the growth template's /tpl/. */
const MOUNT_RE = /^\/tpl-starter\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(.+)$/;

/** Starter keeps the 20-product cap the tier is sold with. */
export const STARTER_PRODUCT_CAP = 20;

/** The two colours the template writes onto :root at boot, kept in one place. */
const PALETTE_TOKENS = [
  'espresso',
  'espresso-soft',
  'ivory',
  'champagne',
  'champagne-deep',
  'rose',
  'beige',
  'ink',
  'ink-muted',
] as const;

/** The bag's localStorage key for one store. */
export function cartStorageKey(slug: string, storeId = ''): string {
  return storeId ? `${slug}.${storeId}.cart.v1` : `${slug}.cart.v1`;
}

/** The wishlist's localStorage key for one store. */
export function wishlistStorageKey(slug: string, storeId = ''): string {
  return storeId ? `${slug}.${storeId}.wishlist.v1` : `${slug}.wishlist.v1`;
}

/** The token the template presents to itself as its data credential. */
const BRIDGE_KEY = 'anaxx-runtime-bridge';

export function starterPublicPathFor(slug: string): string {
  return `/s/${slug}`;
}

export function starterMountFor(slug: string): string {
  return `/tpl-starter/${slug}`;
}

/**
 * The one recognition rule for this template, in one place: the store opts in
 * through its own theme JSON (its own marker, disjoint from the master marker)
 * AND it is at starter tier. Anything else keeps the runtime's render path.
 */
export function isWigStarterTenant(store: Store): boolean {
  if (!isWigStarter(store.theme)) return false;
  const { tier } = resolveTier({ slug: store.slug, dbTier: store.tier });
  return tier === 'starter';
}

/* ------------------------------------------------------------ substitutions */

/**
 * THE currency substitution.
 *
 * The compiled bundle carries its own money() formatter, written for the
 * template's sample (Nigerian) store:
 *
 *     const _e=e=>`\u20a6${new Intl.NumberFormat("en-NG",{maximumFractionDigits:0}).format(e)}`
 *
 * Every price the bundle paints (home card, product page, bag drawer, checkout
 * summary, wishlist) goes through that one function, so the symbol was the
 * template's, not the store's: a KES store still printed naira however correct
 * its stores.currency row and generated config were.
 *
 * Rewritten in memory here to read the resolved config instead, which carries
 * currencySymbol and locale for every store on every tier, so a new store with
 * KES set serves KSh with no per-store edit. Nothing on disk changes.
 */

/**
 * The cart toast was gated on the cart drawer being closed: `toast ${open ?
 * '' : 'is-visible'}`. Every add opens the drawer, so on a product page the
 * toast sat in the DOM at opacity 0 for its whole life and the add was never
 * announced. It now shows whenever it has a message; the drawer still opens.
 */
export function applyStarterToast(text: string): string {
  return text.replace(
    'className:`toast ${e&&!t?"is-visible":""}`',
    'className:`toast ${e?"is-visible":""}`'
  );
}

export function applyStarterCurrency(text: string): string {
  return text.replace(
    /\u20a6\$\{new Intl\.NumberFormat\((["'])en-NG\1,\{maximumFractionDigits:0\}\)\.format\(/g,
    (_match: string, q: string) =>
      '${fe.currencySymbol||"\u20a6"}${new Intl.NumberFormat(fe.locale||' + q + 'en-NG' + q + ',{maximumFractionDigits:0}).format('
  );
}

/**
 * THE cart persistence fix.
 *
 * The starter hydrates its cart once, on mount, through a reader that filters
 * every stored line against the product catalogue it has in memory: items whose
 * productId is not found are dropped. On a cold load the catalogue is still
 * empty (it arrives a fetch later), so every saved line is dropped, the cart
 * state becomes [], and the persist effect writes [] straight back over the
 * store's localStorage key. Reload therefore deletes the cart, and a reloaded
 * checkout page lands on "Your bag is empty".
 *
 * Two changes, both in memory on the way out, nothing on disk:
 *   1. the reader keeps stored lines while the catalogue is empty (using the
 *      line's own saved name/slug/image), and filters only once the catalogue
 *      is present;
 *   2. a resync hook runs immediately after the catalogue loads, so lines whose
 *      product has genuinely been deleted are pruned then, not on mount.
 */
/**
 * The checkout form shipped with the sample store's Nigerian demo strings in it:
 * "e.g. Chidinma Okafor", "0803 000 0000", "e.g. Port Harcourt, Rivers State",
 * a Nigerian city in the contact block and "Nationwide delivery across Nigeria"
 * in the trust strip. Every store inherited them, so a Kenyan storefront asked
 * its customers to type a Nigerian phone number. They are now derived from the
 * store's own locale (falling back to its currency), once, at serve time, for
 * every store on this template.
 */
interface StarterLocaleProfile {
  /** Neutral name example: a name from one country is wrong in the next one. */
  nameExample: string;
  /** Dialling example in the store's own country format. */
  phoneExample: string;
  cityExample: string;
  country: string;
  countryWide: string;
}

function starterLocaleProfile(store: Store): StarterLocaleProfile {
  const locale = String(((store as unknown as { locale?: string }).locale) || '').trim().toLowerCase();
  const currency = String(store.currency || '').toUpperCase();
  const key = locale || ({ KES: 'en-ke', GHS: 'en-gh', NGN: 'en-ng', ZAR: 'en-za', GBP: 'en-gb', USD: 'en-us' } as Record<string, string>)[currency] || '';
  const profiles: Record<string, StarterLocaleProfile> = {
    'en-ke': { nameExample: 'e.g. your full name', phoneExample: '+254 712 345 678', cityExample: 'e.g. Nairobi, Nairobi County', country: 'Kenya', countryWide: 'Kenya-wide' },
    'en-gh': { nameExample: 'e.g. your full name', phoneExample: '+233 24 123 4567', cityExample: 'e.g. Accra, Greater Accra', country: 'Ghana', countryWide: 'Ghana-wide' },
    'en-ng': { nameExample: 'e.g. your full name', phoneExample: '+234 803 123 4567', cityExample: 'e.g. Lagos, Lagos State', country: 'Nigeria', countryWide: 'Nigeria-wide' },
    'en-za': { nameExample: 'e.g. your full name', phoneExample: '+27 82 123 4567', cityExample: 'e.g. Cape Town, Western Cape', country: 'South Africa', countryWide: 'South Africa-wide' },
    'en-gb': { nameExample: 'e.g. your full name', phoneExample: '+44 7700 900123', cityExample: 'e.g. London, Greater London', country: 'United Kingdom', countryWide: 'UK-wide' },
    'en-us': { nameExample: 'e.g. your full name', phoneExample: '+1 555 000 0000', cityExample: 'e.g. Austin, Texas', country: 'United States', countryWide: 'Nationwide' },
  };
  return profiles[key] || { nameExample: 'e.g. your full name', phoneExample: 'your phone number', cityExample: 'e.g. city, region', country: '', countryWide: 'Nationwide' };
}

export function applyStarterLocaleStrings(text: string, store: Store): string {
  const profile = starterLocaleProfile(store);
  const out = text
    .replace(/placeholder:"e\.g\. Chidinma Okafor"/g, `placeholder:${JSON.stringify(profile.nameExample)}`)
    .replace(/placeholder:"0803 000 0000"/g, `placeholder:${JSON.stringify(profile.phoneExample)}`)
    .replace(/placeholder:"e\.g\. Port Harcourt, Rivers State"/g, `placeholder:${JSON.stringify(profile.cityExample)}`);
  if (!profile.country) return out;
  return out
    .replace(/line2:"Port Harcourt, Rivers State",country:"Nigeria"/g, `line2:"",country:${JSON.stringify(profile.country)}`)
    .replace(/"Nationwide delivery across Nigeria"/g, JSON.stringify(`Delivery across ${profile.country}`))
    .replace(/Nigeria-wide delivery is available/g, `${profile.countryWide} delivery is available`);
}

export function applyStarterCartPersistence(text: string): string {
  const start = text.indexOf('function Rm(){');
  if (start < 0) return text;
  const endMarker = 'catch{return[]}}';
  const end = text.indexOf(endMarker, start);
  if (end < 0) return text;
  const reader =
    'function Rm(){try{const e=window.localStorage.getItem(zd);if(!e)return[];const t=JSON.parse(e);' +
    'return Array.isArray(t)?t.filter(function(n){if(!n||typeof n!="object")return!1;' +
    'if(typeof n.key!="string"||!Number.isFinite(n.unitPrice)||!Number.isFinite(n.quantity)||n.quantity<=0)return!1;' +
    'return Cr.length?!!Cr.find(function(l){return l.id===n.productId}):!0}).map(function(n){' +
    'const r=Cr.length?Cr.find(function(i){return i.id===n.productId}):null;' +
    'const l=r&&r.images&&r.images[0];const img=l==null?void 0:l.src;' +
    'return{...n,slug:(r&&r.slug)||n.slug||"",name:(r&&r.name)||n.name||"",image:img!=null?img:n.image,' +
    'quantity:Math.min(n.quantity,Math.max(1,n.maxQuantity||1))}}):[]}catch{return[]}}';
  let out = text.slice(0, start) + reader + text.slice(end + endMarker.length);

  // Keep the hydrate-on-mount call, and hang a resync off it that runs once the
  // catalogue is in memory.
  out = out.replace(
    'n({type:"hydrate",items:Rm()}),o(!0)},[])',
    'n({type:"hydrate",items:Rm()}),o(!0),window.__anaxxCartResync=function(){try{if(!Cr.length)return;n({type:"hydrate",items:Rm()})}catch(err){}}},[])'
  );
  // The catalogue fetch resolves here; a cart saved before it is re-read now.
  out = out.replace('eu(j),', 'eu(j),window.__anaxxCartResync&&window.__anaxxCartResync(),');
  return out;
}

/** Replace the starter's six baked-in category cards with this store's own rows. */
export function applyStarterCategories(text: string, categories: StoreCategory[]): string {
  const pattern = /\[\{id:"lace-front-wigs"[\s\S]*?\}\]/;
  if (!pattern.test(text)) return text;
  const seen = new Set<string>();
  const slug = (value: string, index: number) => {
    const base = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'category-' + (index + 1);
    return ['__proto__', 'constructor', 'tostring'].includes(base) ? 'x-' + base : base;
  };
  const rows = categories.map((row, index) => {
    const name = String(row.name || '').trim();
    let id = slug(name, index), suffix = 2;
    while (seen.has(id)) id = slug(name, index) + '-' + suffix++;
    seen.add(id);
    const raw = typeof row.image_url === 'string' ? row.image_url.trim() : '';
    const image = (raw.startsWith('https://') || (raw.startsWith('/') && !raw.startsWith('//'))) && !/\s/.test(raw) && !raw.includes('\\') ? raw : '';
    return { id, name, shortName: name, caption: '', description: '', image, imageAlt: name };
  }).filter((row) => row.name);
  let out = text.replace(pattern, JSON.stringify(rows));
  // Footer Shop navigation must reflect this store's actual category rows,
  // not the starter template's sample category names and IDs.
  const shopLinks = [
    { label: 'All products', to: '/shop' },
    ...rows.map((row) => ({ label: row.name, to: '/shop?category=' + row.id })),
  ];
  out = out.replace(/\$i=\{shop:\[.*?\],house:/, '$i={shop:' + JSON.stringify(shopLinks) + ',house:');
  // The hero's own call to action ships pointing at the sample store's
  // category id. Give every store a hero button that filters on a category
  // the store actually has.
  if (rows.length) {
    out = out.replace(/(to:)"\/shop\?category=[a-z0-9-]*"/, '$1"/shop?category=' + rows[0].id + '"');
  }
  return out;
}


/**
 * THE starter basename substitution.
 *
 * This template is a compiled React app whose <BrowserRouter> ships with no
 * basename, so its route table is rooted at "/" and on /s/<slug> it would match
 * nothing and paint its own NotFound. The bundle's one Router component carries
 * its default as `basename:t="/"`; that default is replaced with the store's
 * path, in memory, on the way out. Exactly one occurrence exists in the bundle
 * (test/starter-tree.test.ts holds it to that), so the substitution either
 * lands or is provably absent.
 */
/** Make homepage merchandising owner-controlled instead of position-based. */
export function applyStarterProductFlags(text: string): string {
  return text
    .replace('featured:t<8,isNew:t<3', 'featured:!!e.is_featured,isNew:!!e.is_new,createdAt:e.created_at||""')
    // Recent additions: newest uploads first, by UTC-parsed timestamp (timezone-safe).
    .replace('u=n.filter(a=>a.isNew).slice(0,3)', 'u=[...n].sort((a,b)=>(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0)).slice(0,3)')
    .replace('case"newest":return[...y].sort((k,_)=>+!!_.isNew-+!!k.isNew)', 'case"newest":return[...y].sort((k,_)=>(Date.parse(_.createdAt)||0)-(Date.parse(k.createdAt)||0))');
}

export function applyStarterBasename(text: string, basename: string): string {
  return text.replace('basename:t="/"', `basename:t=${JSON.stringify(basename)}`);
}

/**
 * THE starter name substitution.
 *
 * The compiled bundle bakes the sample brand's name into a handful of copy
 * strings (the story paragraph, the order introductions, image alt text). The
 * template's own config already overrides the name everywhere it reads config,
 * but those literals are not config-readable, so a store would otherwise show
 * another store's brand. The exact literal is replaced with the store's own
 * name, in JS-string-safe form, in memory only. Nothing else in the copy is
 * touched (see the report on the template's non-configurable editorial blocks).
 */
export function applyStarterName(text: string, name: string): string {
  const brand = 'Velora Hair';
  if (!name || name === brand) return text;
  const safe = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return text.split(brand).join(safe);
}

/* ---------------------------------------------------------------- the config */

function jsStr(v: string | null | undefined): string {
  return JSON.stringify(v == null ? '' : v);
}

function prettyNumber(raw: string): string {
  return raw ? `+${raw}` : '';
}

/** Currency presentation used by the starter template and its cart layers. */
export function currencyPresentation(currency: string | null | undefined): { symbol: string; locale: string } {
  const code = String(currency || 'NGN').trim().toUpperCase();
  const known: Record<string, { symbol: string; locale: string }> = {
    NGN: { symbol: '₦', locale: 'en-NG' },
    KES: { symbol: 'KSh ', locale: 'en-KE' },
    USD: { symbol: '$', locale: 'en-US' },
    GBP: { symbol: '£', locale: 'en-GB' },
    EUR: { symbol: '€', locale: 'en-IE' },
    GHS: { symbol: 'GH₵', locale: 'en-GH' },
    ZAR: { symbol: 'R', locale: 'en-ZA' },
    CAD: { symbol: 'CA$', locale: 'en-CA' },
    AED: { symbol: 'AED ', locale: 'en-AE' },
  };
  return known[code] || { symbol: `${code} `, locale: 'en' };
}


/** The store's own palette tokens, when its theme is explicit hex values. */
function paletteTokens(theme: unknown): Record<string, string> {
  const p = parsePalette(theme);
  const out: Record<string, string> = {};
  for (const token of PALETTE_TOKENS) {
    const v = (p[token] || '').trim();
    if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v)) out[token] = v;
  }
  return out;
}

/**
 * The template's own config file, generated for one store.
 *
 * Every value here comes from the store's own row (name, tagline, WhatsApp
 * number, currency, theme palette) or from this deployment (the data bridge
 * URL). Nothing is invented, and no database credential is included: the URL
 * the template treats as "supabase" is this runtime's own bridge, which reads
 * the store's rows server-side under the same gate as the page.
 */
export function generateStoreConfig(
  store: Store,
  mount: string,
  preview: boolean,
  origin = ''
): string {
  const number =
    normaliseWhatsAppNumber(store.whatsapp_number) || STARTER_WHATSAPP_FALLBACK[store.slug] || '';
  const palette = paletteTokens(store.theme);
  // The template appends `/rest/v1/<table>` to this value, so the preview flag
  // cannot ride as a query string: it would end up in the middle of the path
  // (`/__db?preview=1/rest/v1/stores`). It is a path segment instead.
  const bridgeUrl = `${origin}${mount}/__db${preview ? '/preview' : ''}`;
  const currency = (store.currency || 'NGN').trim() || 'NGN';
  const money = currencyPresentation(currency);
  return `/*
 * ANAXX store config, generated per request by src/wig/starter.ts.
 * Same shape as the template's own public/assets/js/store-config.js.
 * Nothing here is written to disk.
 */
window.__STORE_CONFIG__ = {
  slug: ${jsStr(store.slug)},
  name: ${jsStr(store.name)},
  tagline: ${jsStr(store.tagline)},
  // No uploaded brand logo means no logo image; never substitute the template favicon.
  logo: ${jsStr(store.logo_url || '')},
  whatsapp: ${jsStr(number)},
  whatsappDisplay: ${jsStr(prettyNumber(number))},
  whatsappIntro: ${jsStr(`Hello ${store.name || 'there'}, I would like to order:`)},

  currency: ${jsStr(currency)},
  currencySymbol: ${jsStr(money.symbol)},
  locale: ${jsStr(money.locale)},

  /* The runtime's own catalogue bridge, not a database endpoint. */
  supabaseUrl: ${jsStr(bridgeUrl)},
  supabaseAnonKey: ${jsStr(BRIDGE_KEY)},

  /* Where this store's routes start, and the two per-store storage keys. The
     bag key is the one the bundle is rewritten to use (src/wig/starter-copy.ts);
     the wishlist key is the layer's own. Two stores never share either. */
  base: ${jsStr(starterPublicPathFor(store.slug))},
  cartKey: ${jsStr(cartStorageKey(store.slug, store.id))},
  wishlistKey: ${jsStr(wishlistStorageKey(store.slug, store.id))},
  palette: ${JSON.stringify(palette, null, 2)},
};
`;
}

/* ------------------------------------------------------------------- assets */

const TEXT_EXT = new Set(['.html', '.js', '.css']);

function extOf(pathname: string): string {
  const dot = pathname.lastIndexOf('.');
  return dot === -1 ? '' : pathname.slice(dot).toLowerCase();
}

function isBundle(rest: string): boolean {
  return /^assets\/index-[A-Za-z0-9_-]+\.js$/.test(rest);
}

/**
 * Starter layer image guards.
 *
 * The compiled starter assumes every product has a photograph. Its shop/home
 * card destructures `const [l, i] = e.images` and then paints `l.src`, so a
 * product with no image throws "Cannot read properties of undefined (reading
 * 'src')" during render and React unmounts the whole tree: empty body, no
 * header, no cards. The quick-search row and both add-to-cart paths read
 * `images[0].src` the same way. Each read now falls back to the runtime's own
 * neutral tile, mounted under this store, so the page always paints.
 *
 * In memory, on the way out; the file on disk stays byte-identical.
 */
export function applyStarterImageGuard(text: string, slug: string): string {
  const ph = JSON.stringify(placeholderSrc(mountForSlug(slug)));
  let out = text;
  // Product card: destructured gallery with no fallback.
  out = out.replace(
    '[l,i]=e.images,',
    `[l,i]=(e.images&&e.images.length?e.images:[{src:${ph},alt:e.name||""}]),`
  );
  // Quick search result row.
  out = out.replace(
    'src:u.images[0].src,',
    `src:(u.images&&u.images[0]&&u.images[0].src)||${ph},`
  );
  // Product page: add to bag.
  out = out.replace(
    'image:i.images[0].src,',
    `image:(i.images&&i.images[0]&&i.images[0].src)||${ph},`
  );
  // Product page: main gallery frame and its thumbnails.
  out = out.replace(
    'src:i.images[p].src,',
    `src:(i.images[p]&&i.images[p].src)||${ph},`
  );
  out = out.replace(
    'src:i.images[p].src,',
    `src:(i.images[p]&&i.images[p].src)||${ph},`
  );
  out = out.replace(
    'alt:i.images[p].alt,',
    'alt:(i.images[p]&&i.images[p].alt)||"",'
  );
  return out;
}

/** The public mount for a slug, without importing the whole serve module graph. */
function mountForSlug(slug: string): string {
  return `/tpl/${slug}`;
}

/** The layer files this template reuses, from public/wig-layer/ in the build. */
const LAYER: Record<string, string> = {
  '__layer/motion.css': 'motion.css',
  '__layer/motion.js': 'motion.js',
  '__layer/pin.css': 'pin.css',
  '__layer/category-motion.css': 'category-motion.css',
  '__layer/category-motion.js': 'category-motion.js',
};

/**
 * The starter's own additive layer (public/wig-starter-layer/): the wishlist
 * tab and its stylesheet. The growth motion layer above is written against the
 * growth markup, so the starter only shares pin.css (a scroll-hide fix, no
 * selectors) and brings its own file for everything else.
 */
const STARTER_LAYER: Record<string, { file: string; type: string }> = {
  '__layer/starter.css': { file: 'starter.css', type: 'text/css; charset=utf-8' },
  '__layer/wishlist.js': { file: 'wishlist.js', type: 'text/javascript; charset=utf-8' },
};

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
  mount: string,
  categories: StoreCategory[]
): Promise<Response | null> {
  if (!rest || rest.includes('..') || rest.startsWith('/')) return null;

  // The runtime's own neutral "no photograph" tile, for a product published
  // before it has a picture. Not part of the approved tree on disk.
  if (isNoImageAsset(rest)) return noImageResponse();

  const upstream = new Request(new URL(`/${STARTER_TREE}/${rest}`, origin).toString(), { method: 'GET' });
  const res = await env.ASSETS.fetch(upstream);
  if (!res.ok) return null;

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('cache-control', 'public, max-age=300');

  if (!TEXT_EXT.has(extOf(rest))) return new Response(res.body, { status: 200, headers });

  // Keep the original template paths until tenant-specific hero replacement
  // has run. Rewriting first made the hero substitution depend on matching a
  // mounted path and could leave the bundled campaign image in place.
  let text = await res.text();
  const blankCopy = starterCopyFor(store)['site.blankCopy'] === 'true';
  // Wig Starter's compiled page does not link its per-store palette layer by
  // default. Add it to this tenant's HTML only when the store has a custom
  // palette, so every decorative token (including the wordmark rule) follows
  // the colours selected in Store Management.
  if (rest === 'index.html' && paletteLayerCss(store.theme)) {
    text = text.replace(
      '</head>',
      `<link rel="stylesheet" href="${mount}/__layer/palette.css" />\\n</head>`
    );
  }
  // The favicon is a root-absolute reference too, and not covered by the
  // shared five-directory rewrite.
  text = text.replace(/(["'(])\/favicon\.svg/g, `$1${mount}/favicon.svg`);
  if (isBundle(rest)) {
    text = applyStarterBasename(text, starterPublicPathFor(store.slug));
    // Every word the template ships with belongs to the store it was designed
    // for, so the copy map is applied here, in memory: nothing on disk changes.
    const starterCopy = starterCopyFor(store);
    text = applyStarterCopy(text, starterCopy, cartStorageKey(store.slug, store.id));
    text = applyStarterProductFlags(text);
    text = applyStarterCategories(text, categories);
    // Prices are painted by the bundle's own money(), which shipped with the
    // template's naira symbol hardcoded. Give it this store's currency instead.
    text = applyStarterCurrency(text);
    // The checkout placeholders came from the Nigerian sample store; they
    // now follow this store's own locale (or currency) instead.
    text = applyStarterLocaleStrings(text, store);
    // A reload must not empty the bag: the template's cart reader drops every
    // stored line while its catalogue is still empty, then saves [] back.
    text = applyStarterCartPersistence(text);
    text = applyStarterToast(text);
    // A product published before it has a photograph must not blank the page:
    // the template's card and its two add-to-cart paths read images[0].src with
    // no check. Neutral tile, this tenant's own, nothing borrowed.
    text = applyStarterImageGuard(text, store.slug);
    // Replace the source hero path before rewriteTreeRefs changes it to the
    // tenant mount. This is shared by every store using Wig Starter.
    text = applyHeroImage(text, 'wig-starter', store.theme);
    // Keep the configured brand as one complete wordmark. Splitting it into
    // first/remaining words caused the second half to be pushed into the mobile
    // menu and styled at a smaller size. The mobile footer also shipped a
    // hard-coded sample prefix; replace that with the complete store name.
    let rawStoreTheme: Record<string, unknown> = {};
    if (store.theme && typeof store.theme === 'object') rawStoreTheme = store.theme as Record<string, unknown>;
    else if (typeof store.theme === 'string' && store.theme.trim().startsWith('{')) {
      try { rawStoreTheme = JSON.parse(store.theme) as Record<string, unknown>; } catch { rawStoreTheme = {}; }
    }
    const configuredDisplayName = typeof rawStoreTheme.display_name === 'string' ? rawStoreTheme.display_name.trim().slice(0, 60) : '';
    const customWordmark = starterCopy['brand.wordmark'] || configuredDisplayName || store.name || 'Store';
    const customWordmarkAccent = starterCopy['brand.wordmarkAccent'] || '';
    const customWordmarkImage = starterCopy['brand.wordmarkImage'] || '';
    text = text.replace(
      /wordmark:\(fe\.name\|\|"[^"]*"\)\.split\(" "\)\[0\],wordmarkAccent:\(fe\.name\|\|"[^"]*"\)\.split\(" "\)\.slice\(1\)\.join\(" "\)\.toLowerCase\(\)/,
      'wordmark:' + JSON.stringify(customWordmark) + ',wordmarkAccent:' + JSON.stringify(customWordmarkAccent)
    );
    text = text.replace(/children:\["[^"]*",J\.wordmarkAccent\]/, 'children:[J.name]');
    if (customWordmarkImage) {
      const original = 's.jsxs("span",{className:"wordmark__text",children:[J.wordmark,s.jsx("span",{className:"wordmark__accent",children:J.wordmarkAccent})]})';
      const image = 's.jsx("img",{src:' + JSON.stringify(customWordmarkImage) + ',alt:J.name,className:"wordmark__image",style:{display:"block",maxWidth:"min(240px, 48vw)",maxHeight:"64px",width:"auto",height:"auto",objectFit:"contain"}})';
      text = text.replace(original, image);
    }
    // The category cards are replaced with this store's database rows below.
    // If no categories exist, remove the section rather than showing sample tiles.
    if (!categories.length) {
      const categoryStart = text.indexOf(
        's.jsxs("section",{className:"section container","aria-labelledby":"categories-title"'
      );
      const categoryEnd = text.indexOf(
        's.jsxs("section",{className:"section section--flush-top container"',
        categoryStart
      );
      if (categoryStart >= 0 && categoryEnd > categoryStart) {
        text = text.slice(0, categoryStart) + text.slice(categoryEnd);
      }
    }
    // Starter keeps a lean page set: the template's extra pages are cut out of
    // the served bundle here, not on disk (public/wig-starter stays identical).
    text = applyStarterLean(text);
    // The three built-in Shop by style photographs are demo assets, not this
    // store's photography. Hide the section until client-owned images exist.
    const styleStart = text.indexOf('s.jsxs("section",{className:"section container","aria-labelledby":"style-title"');
    const styleEnd = text.indexOf('s.jsx("section",{className:"section section--tight new-arrivals"', styleStart);
    if (styleStart >= 0 && styleEnd > styleStart) {
      text = text.slice(0, styleStart) + text.slice(styleEnd);
    }
    // The editorial portrait and featured-collection promo both ship with
    // template demo photography. This tenant has not supplied those images,
    // so remove those two entire sections rather than leaving broken frames.
    const editorialStart = text.indexOf('s.jsx("section",{className:"editorial"');
    const newArrivalsStart = text.indexOf('s.jsx("section",{className:"section section--tight new-arrivals"', editorialStart);
    if (editorialStart >= 0 && newArrivalsStart > editorialStart) {
      text = text.slice(0, editorialStart) + text.slice(newArrivalsStart);
    }
  }
  // Rewrite remaining template-owned root paths only after tenant-specific
  // substitutions, so uploaded absolute URLs are never rewritten.
  text = rewriteTreeRefs(text, mount);
  if (blankCopy && (extOf(rest) === '.js' || extOf(rest) === '.css')) {
    text = clearStarterDemoImages(text);
  }
  headers.set('cache-control', 'no-store');
  return new Response(text, { status: 200, headers });
}

/* --------------------------------------------------------------------- data */

/**
 * The bridge the template's own fetch code reaches. It answers the two
 * PostgREST reads the template makes (`stores?slug=eq.…`, `store_products?…`)
 * with this store's own row and products, and never anything else: the slug in
 * the query is checked against the mount, so one store's bridge cannot read
 * another store's catalogue.
 */
export function storeRowFor(store: Store) {
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    whatsapp_number: normaliseWhatsAppNumber(store.whatsapp_number),
    currency: store.currency ?? null,
  };
}

/**
 * Repoint media that lives in this store's own template mount at the mount the
 * browser is actually using. A product row stores `/tpl-starter/<slug>/…`; on a
 * preview page those files are served under `/tpl-starter/<slug>/p/…`, so the
 * URL is rewritten on the way out. Neither the row nor the file changes.
 */
export function repointMountPaths<T>(value: T, mount: string, assetMount: string): T {
  if (mount === assetMount) return value;
  if (typeof value === 'string') {
    return (value === mount || value.startsWith(`${mount}/`)
      ? assetMount + value.slice(mount.length)
      : value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => repointMountPaths(item, mount, assetMount)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = repointMountPaths(item, mount, assetMount);
    }
    return out as T;
  }
  return value;
}

export function productRowsFor(products: Product[], mount?: string, assetMount?: string) {
  const rows = products
    .slice(0, STARTER_PRODUCT_CAP)
    .map((p) => ({ ...p, is_new: isNewWithin(p.created_at) }));
  return mount && assetMount ? repointMountPaths(rows, mount, assetMount) : rows;
}

/* ------------------------------------------------------------------- routes */

/**
 * Everything under /tpl-starter/<slug>/. Returns null for any other path, so
 * the rest of the runtime, and the growth template's own /tpl/ namespace, are
 * reached exactly as before.
 */
export async function wigStarterRoute(request: Request, url: URL, env: WigEnv): Promise<Response | null> {
  const match = MOUNT_RE.exec(url.pathname);
  if (!match) return null;

  const slug = match[1] as string;
  /* A preview page carries the flag in its own path as well as the query: the
     browser then asks for /tpl-starter/<slug>/p/assets/… and /p/__layer/…,
     which keeps the draft gate on every request without the template's files
     ever knowing about a query string. */
  const rawRest = match[2] as string;
  const pathPreview = rawRest.startsWith('p/');
  const rest = pathPreview ? rawRest.slice(2) : rawRest;
  const mount = starterMountFor(slug);
  /* The bridge URL the generated config hands the template already spells the
     flag out (…/__db/preview/rest/v1/…), so it counts the same as the /p/ mount. */
  const preview =
    pathPreview || rest.startsWith('__db/preview/') || url.searchParams.get('preview') === '1';

  const svc = typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
  const auth = preview && svc ? { key: svc } : undefined;

  const lookup = async (): Promise<Store | null> => {
    let store = await fetchStoreBySlug(slug, auth);
    return store;
  };

  /* The motion/pin layer, reusing public/wig-layer/ exactly as the growth
     template does, so both templates share one layer and one fix. */
  const layerFile = LAYER[rest];
  if (layerFile) {
    const upstream = new Request(new URL(`/wig-layer/${layerFile}`, url.origin).toString(), { method: 'GET' });
    const res = await env.ASSETS.fetch(upstream);
    if (!res.ok) return notFound('The motion layer is not in this build.');
    return new Response(await res.text(), {
      status: 200,
      headers: {
        'content-type': layerFile.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8',
        'cache-control': 'public, max-age=300',
        'x-anaxx-layer': 'wig-motion',
      },
    });
  }

  if (rest === '__layer/new.json') {
    const store = await lookup();
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isWigStarterTenant(store)) return notFound('Store is not on the wig starter template.');
    const rows = await fetchStoreProducts(store.id, auth);
    return json(
      { store: store.slug, window_hours: NEW_WINDOW_HOURS, products: newnessRows(rows) },
      { 'x-anaxx-layer': 'newness', 'x-anaxx-store': store.slug }
    );
  }

  const bridgeMatch = /^__db(?:\/preview)?\/rest\/v1\/(stores|store_products|store_categories)$/.exec(rest);
  if (rest === '__layer/palette.css') {
    const store = await lookup();
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    const css = paletteLayerCss(store.theme);
    if (!css) return notFound('This store uses the template palette.');
    return new Response(css, {
      status: 200,
      headers: {
        'content-type': 'text/css; charset=utf-8',
        'cache-control': 'no-store',
        'x-anaxx-layer': 'wig-starter-palette',
      },
    });
  }

  const starterLayer = STARTER_LAYER[rest];
  if (starterLayer) {
    const upstream = new Request(new URL(`/wig-starter-layer/${starterLayer.file}`, url.origin).toString(), {
      method: 'GET',
    });
    const res = await env.ASSETS.fetch(upstream);
    if (!res.ok) return notFound('The starter layer is not in this build.');
    return new Response(await res.text(), {
      status: 200,
      headers: {
        'content-type': starterLayer.type,
        'cache-control': 'public, max-age=300',
        'x-anaxx-layer': 'wig-starter',
      },
    });
  }

  const isBridge = bridgeMatch !== null;
  const isData = rest === 'data/store.json' || rest === 'data/catalogue.json';

  if (!isBridge && !isData) {
    /* A template file. The copied tree carries no store data, but the config
       file and the bundle carry this store's identity, so the store is
       resolved first: an unpublished store's script must not be served. */
    const store = await lookup();
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isWigStarterTenant(store)) return notFound('Store is not on the wig starter template.');
    const categories = isBundle(rest) ? await fetchStoreCategories(store.id, auth) : [];
    const generated = rest === 'assets/js/store-config.js'
      ? new Response(generateStoreConfig(store, mount, preview, url.origin), {
          status: 200,
          headers: {
            'content-type': 'text/javascript; charset=utf-8',
            'cache-control': 'no-store',
            'x-anaxx-bridge': 'generated',
          },
        })
      : null;
    if (generated) return generated;
    /* The file's own sub-resources (images, fonts) are repointed at the mount
       the browser is actually using, /p/ included: the copied file on disk is
       untouched and the rewritten text only ever exists in this response. */
    const asset = await readStarterAsset(env, rest, store, url.origin, preview ? `${mount}/p` : mount, categories);
    return asset ?? notFound('No such template file.');
  }

  /* Both the bridge and the data URLs carry identity, so they are gated. */
  const store = await lookup();
  if (!store) return notFound('No such store.');
  if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
  if (!isWigStarterTenant(store)) return notFound('Store is not on the wig starter template.');

  const products = productRowsFor(
    await fetchStoreProducts(store.id, auth),
    mount,
    preview ? `${mount}/p` : mount
  );
  const categories = await fetchStoreCategories(store.id, auth);

  if (isBridge) {
    if (bridgeMatch![1] === 'store_categories') {
      return json(categories, { 'x-anaxx-bridge': 'categories', 'x-anaxx-store': store.slug });
    }
    if (bridgeMatch![1] === 'stores') {
      // PostgREST filter the template sends: slug=eq.<slug>. Anything else is
      // answered with this store's own row regardless, but a mismatch is a
      // cross-store read and is refused.
      const wanted = url.searchParams.get('slug');
      if (wanted && wanted.startsWith('eq.') && wanted.slice(3) !== store.slug) {
        return notFound('This bridge serves one store.');
      }
      return json([storeRowFor(store)], {
        'x-anaxx-bridge': 'stores',
        'x-anaxx-store': store.slug,
      });
    }
    return json(products, { 'x-anaxx-bridge': 'products', 'x-anaxx-store': store.slug });
  }

  const body =
    rest === 'data/store.json'
      ? { store: storeRowFor(store), tier: 'starter' }
      : { products, cap: STARTER_PRODUCT_CAP };
  return json(body, { 'x-anaxx-bridge': rest === 'data/store.json' ? 'store' : 'catalogue', 'x-anaxx-store': store.slug });
}

/** The store's page: the template's own index.html, repointed at its mount. */
export async function wigStarterPageResponse(
  env: WigEnv,
  store: Store,
  origin: string,
  preview = false
): Promise<Response> {
  const mount = starterMountFor(store.slug);
  const res = await env.ASSETS.fetch(
    new Request(new URL(`/${STARTER_TREE}/index.html`, origin).toString(), { method: 'GET' })
  );
  if (!res.ok) {
    return new Response('The wig starter template is not in this build.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  /* The head is the template's own. Only the identity strings a store must not
     inherit from the sample are replaced: <title>, the title metas and the
     description metas, from the store's own name and tagline. */
  const assetMount = preview ? `${mount}/p` : mount;
  let html = rewriteTreeRefs(await res.text(), assetMount);
  html = html.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  html = storeTitle(html, store.name || 'Store');
  html = html.replace(
    /(<meta\s+(?:property|name)\s*=\s*"og:site_name"[^>]*?content\s*=\s*")[^"]*(")/i,
    `$1${(store.name || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;')}$2`
  );
  const tagline = (store.tagline || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  if (tagline) {
    html = html.replace(
      /(<meta\s+name\s*=\s*"description"[^>]*?content\s*=\s*")[^"]*(")/i,
      `$1${tagline}$2`
    );
    html = html.replace(
      /(<meta\s+property\s*=\s*"og:description"[^>]*?content\s*=\s*")[^"]*(")/i,
      `$1${tagline}$2`
    );
  }
  const page = applyStoreChrome(injectStarterLayers(html, assetMount, store), store, `${assetMount}/favicon.svg`, `${assetMount}/__layer/new.json`, {
    wideHero: true,
  });
  return new Response(page, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      // Observable on purpose: this page did not come from the runtime renderer.
      'x-anaxx-render': 'wig-starter-template',
      'x-anaxx-layer': 'wig-starter',
      'x-anaxx-store': store.slug,
    },
  });
}

/**
 * The starter's own layers, appended to the template's head after its own
 * stylesheets: the palette (per store), the wishlist stylesheet, and the
 * wishlist script. Everything is served from this runtime's own mount, so the
 * page keeps working under /s/<slug> with no absolute path to the template.
 */
/**
 * /s/<slug>/wishlist is a real page.
 *
 * The starter's compiled router has no wishlist route, so the path fell through
 * to the template's own NotFound ("404 This page has moved on") even though the
 * tenant layer already keeps a wishlist in localStorage and paints it in a
 * panel. This serves the same template head (fonts, stylesheet, palette layer,
 * wishlist stylesheet) with the SPA bundle left out, and lists the saved pieces
 * from the layer's own storage key, so the saved items, their KSh prices and
 * their removal all work without the router.
 */
/*
 * A store whose row has no WhatsApp number yet has no order destination at all:
 * the checkout builds a wa.me link with the number missing, so the customer's
 * order goes nowhere. These are numbers the owner has given us for the store
 * they belong to, used only while that store's own row is still empty; the
 * moment the field is filled in the admin, the row's value wins.
 */
const STARTER_WHATSAPP_FALLBACK: Record<string, string> = {
  'zawadi-crown': '254719231692',
};

export async function wigStarterWishlistResponse(
  env: WigEnv,
  store: Store,
  origin: string,
  preview: boolean
): Promise<Response> {
  const mount = starterMountFor(store.slug);
  const assetMount = preview ? `${mount}/p` : mount;
  const res = await env.ASSETS.fetch(
    new Request(new URL(`/${STARTER_TREE}/index.html`, origin).toString(), { method: 'GET' })
  );
  if (!res.ok) {
    return new Response('The wig starter template is not in this build.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  let html = rewriteTreeRefs(await res.text(), assetMount);
  html = html.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  html = storeTitle(html, 'Wishlist · ' + (store.name || 'Store'));
  // The template's router owns every path in the SPA and has no wishlist route,
  // so this page ships without it: the saved pieces come from storage instead.
  html = html.replace(/<script[^>]*src="[^"]*assets\/index-[^"]*\.js"[^>]*><\/script>\s*/i, '');
  html = html.replace(
    '<div id="root"></div>',
    '<div id="root"><main class="section container wl-page">' +
      '<p class="eyebrow">Saved for later</p>' +
      '<h1 class="section__title">Your wishlist</h1>' +
      '<p class="wl-page__count" id="wl-count"></p>' +
      '<p class="wl-page__empty" id="wl-empty" hidden>Nothing saved yet. Tap the heart on any piece to keep it here.</p>' +
      '<div class="wl-page__grid" id="wl-items"></div>' +
      '</main></div>'
  );
  const script =
    '<script>(function(){' +
    'var cfg=window.__STORE_CONFIG__||{};' +
    'var BASE=String(cfg.base||("/s/"+cfg.slug)).replace(/\\/+$/,"");' +
    'var KEY=cfg.wishlistKey||((cfg.slug||"")+".wishlist.v1");' +
    'var prev=new URLSearchParams(location.search).get("preview")==="1";' +
    'var q=prev?"?preview=1":"";' +
    'var list=[];try{list=JSON.parse(localStorage.getItem(KEY)||"[]")||[];}catch(e){list=[];}' +
    'if(!Array.isArray(list))list=[];' +
    'var wrap=document.getElementById("wl-items");' +
    'var empty=document.getElementById("wl-empty");' +
    'var count=document.getElementById("wl-count");' +
    'function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;"}[c];});}' +
    'if(!wrap)return;' +
    'if(!list.length){if(empty)empty.hidden=false;if(count)count.textContent="";return;}' +
    'if(empty)empty.hidden=true;' +
    'if(count)count.textContent=list.length+(list.length===1?" piece saved":" pieces saved");' +
    'wrap.innerHTML=list.map(function(it,i){' +
    'var href=BASE+"/product/"+encodeURIComponent(it.slug||"")+q;' +
    'return \'<article class="wl-item">\'+' +
    '(it.image?\'<a class="wl-item__media" href="\'+href+\'"><img src="\'+esc(it.image)+\'" alt="\'+esc(it.name)+\'" loading="lazy" /></a>\':"")+' +
    '\'<div class="wl-item__body"><h2 class="wl-item__name"><a href="\'+href+\'">\'+esc(it.name||it.slug)+\'</a></h2>\'+\'<p class="wl-item__price">\'+esc(it.priceText||"")+\'</p>\'+\'<div class="wl-item__actions"><a class="link-underline" href="\'+href+\'">View piece</a>\'+\'<button type="button" class="wl-item__remove" data-i="\'+i+\'">Remove</button></div></div></article>\';' +
    '}).join("");' +
    'wrap.addEventListener("click",function(ev){var b=ev.target.closest("[data-i]");if(!b)return;' +
    'list.splice(Number(b.getAttribute("data-i")),1);' +
    'try{localStorage.setItem(KEY,JSON.stringify(list));}catch(e){}location.reload();});' +
    '})();</script>';
  html = html.replace('</body>', script + '</body>');
  const page = applyStoreChrome(injectStarterLayers(html, assetMount, store), store, `${assetMount}/favicon.svg`, `${assetMount}/__layer/new.json`, {
    wideHero: true,
  });
  return new Response(page, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-anaxx-render': 'wig-starter-wishlist',
      'x-anaxx-store': store.slug,
    },
  });
}

/**
 * /s/<slug>/cart is a real page.
 *
 * The bag is a drawer in this template's compiled bundle and its router has no
 * /cart route, so the path fell through to the template's own NotFound: the
 * header badge said "2" while the page body said "404 This page has moved on".
 * Same treatment as the wishlist: the template head with the SPA bundle left
 * out, and the lines read straight out of the layer's own cart key, so the bag
 * has a real URL with real line items, quantities, a subtotal and a remove.
 * Quantity and removal write back to the same key the drawer uses, so the
 * drawer and the page never disagree.
 */
export async function wigStarterCartResponse(
  env: WigEnv,
  store: Store,
  origin: string,
  preview: boolean
): Promise<Response> {
  const mount = starterMountFor(store.slug);
  const assetMount = preview ? `${mount}/p` : mount;
  const res = await env.ASSETS.fetch(
    new Request(new URL(`/${STARTER_TREE}/index.html`, origin).toString(), { method: 'GET' })
  );
  if (!res.ok) {
    return new Response('The wig starter template is not in this build.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  let html = rewriteTreeRefs(await res.text(), assetMount);
  html = html.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  html = storeTitle(html, 'Your bag · ' + (store.name || 'Store'));
  html = html.replace(/<script[^>]*src="[^"]*assets\/index-[^"]*\.js"[^>]*><\/script>\s*/i, '');
  html = html.replace(
    '<div id="root"></div>',
    '<div id="root"><main class="section container bag-page">' +
      '<p class="eyebrow">Ready when you are</p>' +
      '<h1 class="section__title">Your bag</h1>' +
      '<p class="bag-page__count" id="bag-count"></p>' +
      '<p class="bag-page__empty" id="bag-empty" hidden>Your bag is empty. Add a piece and it will show up here.</p>' +
      '<div class="bag-page__lines" id="bag-lines"></div>' +
      '<div class="bag-page__foot" id="bag-foot" hidden>' +
      '<p class="bag-page__subtotal" id="bag-subtotal"></p>' +
      '<a class="btn btn--primary" id="bag-checkout" href="#">Checkout</a>' +
      '</div>' +
      '</main></div>'
  );
  const script = `<script>(function(){
var cfg=window.__STORE_CONFIG__||{};
var BASE=String(cfg.base||("/s/"+cfg.slug)).replace(/\\/+$/,"");
var KEY=cfg.cartKey||((cfg.slug||"")+".cart.v1");
var prev=new URLSearchParams(location.search).get("preview")==="1";
var q=prev?"?preview=1":"";
function read(){var l=[];try{l=JSON.parse(localStorage.getItem(KEY)||"[]")||[];}catch(e){l=[];}
if(!Array.isArray(l))l=[];return l.filter(function(x){return x&&x.slug;});}
function write(l){try{localStorage.setItem(KEY,JSON.stringify(l));}catch(e){}}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
function money(n){var v=Number(n)||0;
return (cfg.currencySymbol||"₦")+new Intl.NumberFormat(cfg.locale||"en-NG",{maximumFractionDigits:0}).format(v);}
var wrap=document.getElementById("bag-lines");
if(!wrap)return;
function paint(){
 var list=read();
 var empty=document.getElementById("bag-empty");
 var count=document.getElementById("bag-count");
 var foot=document.getElementById("bag-foot");
 if(!list.length){wrap.innerHTML="";if(empty)empty.hidden=false;if(count)count.textContent="";
  if(foot)foot.hidden=true;return;}
 if(empty)empty.hidden=true;
 var units=list.reduce(function(s,i){return s+(Number(i.quantity)||1);},0);
 if(count)count.textContent=units+(units===1?" piece in your bag":" pieces in your bag");
 var subtotal=0;
 wrap.innerHTML=list.map(function(it,i){
  var qty=Number(it.quantity)||1;var unit=Number(it.unitPrice)||0;subtotal+=unit*qty;
  var href=BASE+"/product/"+encodeURIComponent(it.slug||"")+q;
  return '<article class="bag-line" data-i="'+i+'">'+
   (it.image?'<a class="bag-line__media" href="'+href+'"><img src="'+esc(it.image)+'" alt="'+esc(it.name)+'" loading="lazy" /></a>':"")+
   '<div class="bag-line__body"><h2 class="bag-line__name"><a href="'+href+'">'+esc(it.name||it.slug)+'</a></h2>'+
   '<p class="bag-line__unit">'+money(unit)+'</p>'+
   '<div class="bag-line__qty"><button type="button" class="bag-qty" data-act="dec" aria-label="Fewer">-</button>'+
   '<span class="bag-line__count" data-qty>'+qty+'</span>'+
   '<button type="button" class="bag-qty" data-act="inc" aria-label="More">+</button></div></div>'+
   '<div class="bag-line__end"><p class="bag-line__total">'+money(unit*qty)+'</p>'+
   '<button type="button" class="bag-line__remove" data-act="rm">Remove</button></div></article>';
 }).join("");
 var sub=document.getElementById("bag-subtotal");
 if(sub)sub.textContent="Subtotal "+money(subtotal);
 if(foot)foot.hidden=false;
 var co=document.getElementById("bag-checkout");
 if(co)co.setAttribute("href",BASE+"/checkout"+q);
}
wrap.addEventListener("click",function(ev){
 var b=ev.target.closest("[data-act]");if(!b)return;
 var row=b.closest(".bag-line");if(!row)return;
 var i=Number(row.getAttribute("data-i"));var list=read();var line=list[i];if(!line)return;
 var act=b.getAttribute("data-act");
 if(act==="rm"){list.splice(i,1);}
 else{var max=Number(line.maxQuantity)||99;var qty=Number(line.quantity)||1;
  qty=act==="inc"?Math.min(max,qty+1):Math.max(1,qty-1);line.quantity=qty;list[i]=line;}
 write(list);paint();
 var c=document.querySelector(".cart-count, [class*=cart-count]");
 if(c)c.textContent=String(read().reduce(function(s,i){return s+(Number(i.quantity)||1);},0));
});
paint();
})();</script>`;
  const style =
    '<style>.bag-page{max-width:900px;margin:0 auto;padding:clamp(2rem,6vw,4rem) 1.25rem}' +
    '.bag-page__count,.bag-page__empty{color:var(--ink-soft,#6b6257);margin:.35rem 0 1.5rem}' +
    '.bag-line{display:grid;grid-template-columns:88px minmax(0,1fr) auto;gap:1rem;align-items:center;padding:1rem 0;border-top:1px solid rgba(0,0,0,.1)}' +
    '.bag-line__media img{width:88px;height:110px;object-fit:cover;border-radius:12px}' +
    '.bag-line__name{font-size:1.05rem;margin:0 0 .25rem}' +
    '.bag-line__unit{font-size:.9rem;opacity:.7;margin:0 0 .4rem}' +
    '.bag-line__qty{display:inline-flex;align-items:center;gap:.55rem}' +
    '.bag-qty{width:2rem;height:2rem;border-radius:50%;border:1px solid rgba(0,0,0,.2);background:transparent;cursor:pointer;font-size:1rem;line-height:1}' +
    '.bag-line__count{min-width:1.2rem;text-align:center}' +
    '.bag-line__end{text-align:right;display:grid;gap:.4rem;justify-items:end}' +
    '.bag-line__total{font-weight:600;margin:0}' +
    '.bag-line__remove{background:none;border:0;text-decoration:underline;cursor:pointer;font-size:.85rem;color:inherit;opacity:.75}' +
    '.bag-page__foot{display:flex;flex-wrap:wrap;gap:1rem;align-items:center;justify-content:space-between;border-top:1px solid rgba(0,0,0,.1);margin-top:1rem;padding-top:1.25rem}' +
    '.bag-page__subtotal{font-size:1.15rem;font-weight:600;margin:0}</style>';
  html = html.replace('</head>', style + '</head>');
  html = html.replace('</body>', script + '</body>');
  const page = applyStoreChrome(injectStarterLayers(html, assetMount, store), store, `${assetMount}/favicon.svg`, `${assetMount}/__layer/new.json`, {
    wideHero: true,
  });
  return new Response(page, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-anaxx-render': 'wig-starter-cart',
      'x-anaxx-store': store.slug,
    },
  });
}

export function injectStarterLayers(html: string, mount: string, store: Store): string {
  const palette = paletteLayerCss(store.theme);
  const links = [
    `<link rel="stylesheet" href="${mount}/__layer/starter.css" />`,
    palette ? `<link rel="stylesheet" href="${mount}/__layer/palette.css" />` : '',
    /* The owner's own post-launch fix, shared with the growth template: the
       header must stay pinned instead of fading on scroll-down. Served from
       public/wig-layer/pin.css through the mount, last so it wins. */
    `<link rel="stylesheet" href="${mount}/__layer/pin.css" />`,
    `<link rel="stylesheet" href="${mount}/__layer/category-motion.css" />`,
  ]
    .filter(Boolean)
    .join('\n    ');
  const js = `<script defer src="${mount}/__layer/wishlist.js"></script>\n    <script defer src="${mount}/__layer/category-motion.js"></script>`;
  return html.replace(/<\/head>/i, `    ${links}\n    ${js}\n    ${logoMark(store.logo_url)}\n  </head>`);
}


function logoMark(logoUrl: string | null | undefined): string {
  const raw = typeof logoUrl === 'string' ? logoUrl.trim() : '';
  if (!/^https?:\/\//i.test(raw)) return '';
  if (/favicon|strand\.svg/i.test(raw)) return '';
  const safe = raw.replace(/["\\)]/g, '');
  return `<style>
.wordmark{display:grid!important;grid-template-columns:34px minmax(0,1fr);grid-template-rows:auto auto;column-gap:.55rem;row-gap:3px;align-items:center;justify-self:start;min-width:0;max-width:100%;flex-direction:unset!important}
.wordmark::before{content:"";grid-column:1;grid-row:1 / 3;display:block;width:34px;height:34px;border-radius:50%;background:transparent url("${safe}") center/cover no-repeat}
.wordmark__text{grid-column:2;grid-row:1;white-space:nowrap;min-width:0;font-size:1.85rem!important;font-weight:650!important;letter-spacing:-.025em}
@media (min-width:980px){.wordmark__text{font-size:2.05rem!important}}
.hero__media img{opacity:1!important;transform:none!important}
.wordmark__rule{grid-column:2;grid-row:2;width:100%!important}
@media (min-width:980px){.wordmark{grid-template-columns:40px minmax(0,1fr)}.wordmark::before{width:40px;height:40px}}
</style>`;
}
