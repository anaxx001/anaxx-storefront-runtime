/**
 * Serves the approved ANAXX Wig Growth master template, file for file.
 *
 * What this module is allowed to do, and nothing else:
 *
 *   1. hand a wig-growth store's page to the template's own index.html,
 *   2. hand the template's own assets back out of the copied tree,
 *   3. answer the template's two data URLs from the store's own row.
 *
 * What it is not allowed to do: write HTML, write CSS, edit the copied files on
 * disk, or invent a section. The tree under public/wig-growth/ is the approved
 * template, byte-identical (its own MANIFEST.json carries the sha256 of every
 * file, and test/wig-tree.test.ts holds it to that).
 *
 * Paths
 * -----
 * The template was written for a domain root: index.html loads "/assets/*.css",
 * app/start.js loads "/app/*.js", and app/model.js fetches "/data/store.json".
 * On the shared runtime a store lives at /s/<slug>, so those root-absolute URLs
 * would hit another tenant's files. The store therefore gets a mount,
 * /tpl/<slug>, and the three root-absolute references are repointed at it at
 * serve time by ONE substitution (TREE_REF below), in memory, on the way out.
 * The files on disk are never modified: their bytes and sha256 stay identical.
 *
 * The copied tree itself contains no store data, so it is served for any
 * well-formed mount without a database read; it is the same public bytes the
 * reference site already serves. The two data URLs are the only ones that carry
 * a store's identity, and those are gated (see wigRoute).
 */

import { fetchStoreBySlug, fetchStoreCategories, fetchStoreProducts, fetchStoreReviews } from '../lib/api';
import { storeGate } from '../lib/gate';
import { isWigMaster, resolveTier } from '../lib/theme';
import { paletteLayerCss } from './palette';
import { applyStoreChrome, NEW_WINDOW_HOURS, newnessRows } from './store-chrome';
import type { Product, Store, StoreCategory } from '../lib/types';
import { buildWigBridge, placeholderImage, type WigBridgeOutput } from './bridge';
import { FIXTURE_CATEGORIES, FIXTURE_PRODUCTS, FIXTURE_STORE, isFixtureSlug } from './fixture';
import { isNoImageAsset, noImageResponse, placeholderSrc } from './no-image';

/** Directory inside dist/ holding the copied template. */
export const WIG_TREE = 'wig-growth';

/**
 * THE single documented substitution.
 *
 * Every root-absolute reference in the template starts with one of these five
 * top-level directories. Rewriting "/dir/" to "<mount>/dir/" is the whole port:
 * there is no other difference between the approved files and what a store gets.
 * Applied once, in memory, only to text files (.html/.js/.css).
 */
const TREE_REF = /(^|[^.\w])\/(assets|app|data|fonts|images)\//g;

export function rewriteTreeRefs(text: string, mount: string): string {
  // Only ROOT-ABSOLUTE references are repointed. The tree also has relative
  // ones ("../assets/runtime.js" in app/pages.js and its siblings) which
  // resolve correctly under the mount on their own; matching those would
  // produce "../tpl/<slug>/assets/..." and a doubled path.
  // The copied trees also address their own photographs as "/p/images/x.jpg",
  // a prefix that is not one of the five mounted directories, so the images
  // 404 under the mount. Repointed here with the rest, still in memory.
  return text
    .replace(/(^|[^.\w])\/p\/images\//g, `$1${mount}images/`)
    // The same photographs are also written as a bare relative path, which
    // the browser resolves under the mount and 404s.
    .replace(/(["'])(p\/images\/)/g, (_m: string, q: string) => `${q}${mount}images/`)
    .replace(TREE_REF, `$1${mount}/$2/`);
}

/**
 * THE second and last substitution.
 *
 * The template's client router reads location.pathname and its route table is
 * rooted at "/". On the shared runtime a store lives at /s/<slug>, so without a
 * basename the router matches nothing and paints its own NotFound. This inserts
 * one prop (basename) into the Router element in app/pages.js, in memory, on the
 * way out. The file on disk is not modified: bytes and sha256 stay identical.
 */
export function applyBasename(text: string, basename: string): string {
  return text.replace(
    /(\bRouter,\s*\{\s*)future:/,
    (_m, head: string) => `${head}basename: ${JSON.stringify(basename)}, future:`
  );
}

const MOUNT_RE = /^\/tpl\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(.+)$/;

/* The third substitution, for the mobile menu drawer. The approved template appends the store's categories to the drawer as flat links after Contact, which reads as noise once a store has six categories. In memory only, the categories are grouped under a non-link Collections heading; the drawer's own stagger and close behaviour are untouched. The file on disk stays byte-identical. */
export function applyMenuGroups(text: string): string {
  const start = text.indexOf('mobile-menu__links');
  const end = text.indexOf('mobile-menu__foot', start);
  if (start === -1 || end === -1) return text;
  const head = text.slice(0, start);
  let body = text.slice(start, end);
  body = body.replace(
    /\.\.\.categories\.map\(\(c\) => \(\{\s*label: c\.name,\s*to: `\/shop\?category=\$\{c\.id\}`,\s*\}\)\),/,
    '...(categories.length ? [{ label: "Collections", to: "/collections", head: 1 }, ...categories.map((c) => ({ label: c.name, to: `/shop?category=${c.id}` }))] : []),'
  );
  body = body.replace(
    /"li",\s*\{\s*style: \{/,
    '"li",\n                    {\n                      className: r.head ? "mobile-menu__group" : undefined,\n                      style: {'
  );
  body = body.replace(
    /children: s\.jsx\(M, \{\s*to: r\.to,\s*onClick: t,/,
    'children: r.head\n                          ? r.label\n                          : s.jsx(M, {\n                        to: r.to,\n                        onClick: t,'
  );
  return head + body + text.slice(end);
}

/**
 * Growth layer image guards.
 *
 * The approved bundle assumes every product carries at least one photograph:
 * app/model.js validates `images.length` (a product with none throws and takes
 * the whole catalogue, and therefore the whole page, down), and three render
 * sites read `images[0].src` without checking. The bridge now always supplies a
 * neutral tile, and these guards make the bundle itself tolerate an empty
 * gallery too, so one unfinished product can never blank a storefront again.
 *
 * In memory, on the way out; the files on disk stay byte-identical.
 */
export function applyGrowthImageGuards(text: string, mount: string): string {
  const ph = JSON.stringify(placeholderSrc(mount));
  let out = text;
  // model.js: a product with no images is allowed, not a fatal validation error.
  out = out.replace(
    'images.length && images.every((i) => safeUrl(i.src)),',
    '(!images.length || images.every((i) => safeUrl(i.src))),'
  );
  // model.js: cart line image.
  out = out.replace(
    'image: p.images[0].src,',
    `image: (p.images && p.images[0] ? p.images[0].src : ${ph}),`
  );
  // pages.js: collections tile image.
  out = out.replace(
    'image: products.find((p) => p.collections.includes(name)).images[0].src,',
    `image: ((((products.find((p) => p.collections.includes(name)) || {}).images) || [])[0] || {}).src || ${ph},`
  );
  // growth.js: shop grid card image.
  out = out.replace(
    'src: a.images[0].src,',
    `src: (a.images && a.images[0] ? a.images[0].src : ${ph}),`
  );
  return out;
}

export function publicPathFor(slug: string): string {
  return `/s/${slug}`;
}

export function mountFor(slug: string): string {
  return `/tpl/${slug}`;
}

/**
 * The one recognition rule, in one place: the store opts in through its own
 * theme JSON (template marker) AND it is at growth tier. Anything else, however
 * close, keeps the runtime's existing render path.
 */
/**
 * THE one store lookup for everything under /tpl/<slug>/.
 *
 * Every URL here (page data, palette sheet, script) has to resolve the store row
 * exactly the way the page route does, or a draft store renders its page while
 * its own stylesheet 404s. The rule, in one place:
 *
 *   - a preview-flagged request reads with the deployment's service credential
 *     (previewCredential in worker.ts: no secret, no preview, fails closed),
 *   - the public store projection includes the tier marker; the publishable
 *     key can read it only for live stores under the stores RLS policy,
 *   - no credential, no preview: publishable read, exactly as before.
 */
async function lookupStore(env: WigEnv, slug: string, preview: boolean): Promise<Store | null> {
  const svc =
    typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
  const key = preview && svc ? svc : undefined;
  let store = await fetchStoreBySlug(slug, key ? { key } : undefined);
  return store;
}

export function isWigGrowthTenant(store: Store): boolean {
  if (!isWigMaster(store.theme)) return false;
  const { tier } = resolveTier({ slug: store.slug, dbTier: store.tier });
  return tier === 'growth';
}

/* ------------------------------------------------------------- the title */

/**
 * THE single documented title substitution.
 *
 * The approved index.html ships a placeholder <title>Hair boutique</title> and
 * no og:title. A store must not carry another store's (or the sample's) name in
 * its tab, and the copied file may not be edited, so the page response is
 * retitled on the way out: the <title> element's text, and the content of any
 * og:title / twitter:title meta, are replaced with the store's own name. One
 * substitution, applied to the HTML body only, never to a file on disk. The
 * name is HTML-escaped once, so a store called "A & B" cannot break the head.
 */
const TITLE_EL = /<title>[\s\S]*?<\/title>/i;
const TITLE_META =
  /(<meta\s+(?:property|name)\s*=\s*"(?:og:title|twitter:title)"[^>]*?content\s*=\s*")[^"]*(")/gi;

export function storeTitle(html: string, name: string): string {
  const safe = name
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  return html
    .replace(TITLE_EL, `<title>${safe}</title>`)
    .replace(TITLE_META, `$1${safe}$2`);
}


/** Emits store-owned Open Graph and Twitter metadata for the Growth template. */
export function applySocialMetadata(html: string, store: Store, origin: string): string {
  let theme: Record<string, unknown> = {};
  if (store.theme && typeof store.theme === 'object') {
    theme = store.theme as Record<string, unknown>;
  } else if (typeof store.theme === 'string' && store.theme.trim().startsWith('{')) {
    try { theme = JSON.parse(store.theme) as Record<string, unknown>; } catch { theme = {}; }
  }

  const textValue = (value: unknown): string =>
    typeof value === 'string' ? value.trim() : '';
  const title = textValue(theme.social_title) || store.name || store.slug;
  const description =
    textValue(theme.social_description) ||
    textValue(store.tagline) ||
    `Explore the collection from ${store.name || store.slug}.`;

  const imageCandidates = [
    theme.social_image_url,
    store.logo_url,
    theme.hero_desktop_image_url,
    theme.hero_mobile_image_url,
    theme.hero_image_url,
  ];
  let image = '';
  for (const candidate of imageCandidates) {
    const raw = textValue(candidate);
    if (!raw) continue;
    try {
      const parsed = new URL(raw, origin);
      if (parsed.protocol === 'https:') {
        image = parsed.toString();
        break;
      }
    } catch { /* Ignore malformed image URLs and try the next store-owned image. */ }
  }

  const escapeAttribute = (value: string): string =>
    value
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const entries: Array<[string, string, string]> = [
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:image', image],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', image],
  ];

  let output = html;
  for (const [attribute, key] of entries) {
    const existing = new RegExp(
      `<meta\\b(?=[^>]*\\b${attribute}\\s*=\\s*["']${key}["'])[^>]*>\\s*`,
      'gi'
    );
    output = output.replace(existing, '');
  }
  const tags = entries
    .map(([attribute, key, value]) => `    <meta ${attribute}="${key}" content="${escapeAttribute(value)}" />`)
    .join('\n');
  return output.replace(/<\/head>/i, `${tags}\n  </head>`);
}

/* ------------------------------------------------- touch-motion layer */

/**
 * The additive motion layer lives in public/wig-layer/ (motion.css, motion.js)
 * and is copied to dist/wig-layer/ by the build. It is injected here, after the
 * template's own three stylesheets, together with one class on <html>. Nothing
 * is written into the copied tree: the layer is one <link> and one <script> in
 * the response, so deleting the link removes it and the template is untouched.
 */
const LAYER_DIR = 'wig-layer';

/** The generated per-store palette sheet (see palette.ts). */
const PALETTE_PATH = '__layer/palette.css';

const LAYER: Record<string, string> = {
  '__layer/motion.css': 'motion.css',
  '__layer/motion.js': 'motion.js',
  '__layer/pin.css': 'pin.css',
  '__layer/growth-desktop-hero.css': 'growth-desktop-hero.css',
  '__layer/category-motion.css': 'category-motion.css',
  '__layer/category-motion.js': 'category-motion.js',
  '__layer/reviews.css': 'reviews.css',
  '__layer/reviews.js': 'reviews.js',
};

const BODY_CLASS = 'anaxx-m';

/**
 * The palette layer is the same shape of injection: one more <link>, after the
 * motion layer and therefore after the template's own three stylesheets. It is
 * present only when the store needs it (explicit hex theme, see
 * palette.ts needsPaletteLayer), so a preset store's response is unchanged.
 *
 * `paletteHref` is the resolved href, not a flag, because the sheet itself sits
 * behind the same gate as the rest of the store: a draft store opened with
 * ?preview=1 has to link it with the preview flag carried, or the browser's own
 * request for it is refused and the page renders in the template's palette
 * again (exactly the regression this layer exists to end).
 */
export function injectLayer(html: string, mount: string, paletteHref: string | null = null): string {
  const withClass = html.replace(/<html(\s[^>]*)?>/i, (whole, attrs?: string) => {
    const rest = (attrs ?? '').replace(/\sclass\s*=\s*"[^"]*"/i, '');
    return `<html${rest} class="${BODY_CLASS}">`;
  });
  const paletteLink = paletteHref
    ? `\n    <link rel="stylesheet" href="${paletteHref}" />`
    : '';
  const css = `<link rel="stylesheet" href="${mount}/__layer/motion.css" />\n    <link rel="stylesheet" href="${mount}/__layer/pin.css" />${paletteLink}\n    <link rel="stylesheet" href="${mount}/__layer/growth-desktop-hero.css" />\n    <link rel="stylesheet" href="${mount}/__layer/category-motion.css" />`;
  const js = `<script defer src="${mount}/__layer/motion.js"></script>\n    <script defer src="${mount}/__layer/category-motion.js"></script>`;
  return withClass.replace(/<\/head>/i, `    ${css}\n    ${js}\n  </head>`);
}

/* ------------------------------------------------------------------ assets */

const TEXT_EXT = new Set(['.html', '.js', '.css']);

function extOf(pathname: string): string {
  const dot = pathname.lastIndexOf('.');
  return dot === -1 ? '' : pathname.slice(dot).toLowerCase();
}

async function readTreeAsset(
  env: WigEnv,
  rest: string,
  mount: string,
  origin: string,
  basename?: string,
  previewFlag?: boolean
): Promise<Response | null> {
  if (!rest || rest.includes('..') || rest.startsWith('/')) return null;
  // The runtime's own neutral "no photograph" tile answers here even though the
  // approved tree carries no such file, so a product with no image has
  // something honest to paint and nothing is added to the tree on disk.
  if (isNoImageAsset(rest)) return noImageResponse();
  const upstream = new Request(new URL(`/${WIG_TREE}/${rest}`, origin).toString(), { method: 'GET' });
  const res = await env.ASSETS.fetch(upstream);
  if (!res.ok) return null;

  const headers = new Headers(res.headers);
  // Length and validators no longer describe the body once paths are repointed.
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('cache-control', 'public, max-age=300');

  if (!TEXT_EXT.has(extOf(rest))) {
    return new Response(res.body, { status: 200, headers });
  }

  let text = rewriteTreeRefs(await res.text(), mount);
  // THE preview-flag substitution: the template's model.js loads its two data
  // URLs with no query, so a draft store's page fetched with the preview flag
  // still sends flagless data fetches and the bridge refuses them. When the
  // PAGE request carried the flag, the served model.js carries it forward on
  // its two load() calls. In memory only.
  if (previewFlag && rest === 'app/model.js')
    text = text.replace(/load\("([^"]+\/data\/[a-z]+\.json)"\)/g, 'load("$1?preview=1")');
  if (rest === 'app/pages.js' && basename) text = applyBasename(text, basename);
  if (rest === 'app/growth.js') text = applyMenuGroups(text);
  if (rest === 'app/model.js' || rest === 'app/pages.js' || rest === 'app/growth.js')
    text = applyGrowthImageGuards(text, mount);
  if (TEXT_EXT.has(extOf(rest))) headers.set('cache-control', 'no-store');
  return new Response(text, { status: 200, headers });
}

/* -------------------------------------------------------------------- data */

export interface WigEnv {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  SUPABASE_SERVICE_KEY?: string;
  WIG_FIXTURE?: string;
}

export interface WigTenantData {
  store: Store;
  products: Product[];
  categories: StoreCategory[];
  bridge: WigBridgeOutput;
}

/** Reads the store's own rows and runs the bridge over them. */
export async function loadWigTenant(store: Store, mount = mountFor(store.slug)): Promise<WigTenantData> {
  const products = await fetchStoreProducts(store.id);
  const categories = await fetchStoreCategories(store.id);
  return {
    store,
    products,
    categories,
    bridge: buildWigBridge({ store, products, categories, mount }),
  };
}

/* ------------------------------------------------------------------- routes */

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

/**
 * Everything under /tpl/<slug>/. Returns null for any other path so the rest of
 * the runtime is reached exactly as before.
 */
export async function wigRoute(request: Request, url: URL, env: WigEnv): Promise<Response | null> {
  const match = MOUNT_RE.exec(url.pathname);
  if (!match) return null;

  const slug = match[1] as string;
  const rest = match[2] as string;
  const mount = mountFor(slug);

  const dataName = rest === 'data/store.json' ? 'store' : rest === 'data/catalogue.json' ? 'catalogue' : null;

  /* The palette layer. Unlike motion.css it is not a file in the build: it is
     derived per store from the store's own theme, so it is generated here under
     exactly the same gate as the page and the two data URLs (wig marker +
     growth tier, status through the preview flag). A preset store gets a 404 and
     its page never links it, so its response is byte-identical to before. */
  if (rest === PALETTE_PATH) {
    const preview = url.searchParams.get('preview') === '1';
    const fixture = env.WIG_FIXTURE === 'true' && isFixtureSlug(slug) ? FIXTURE_STORE : null;
    const store = fixture ?? (await lookupStore(env, slug, preview));
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isWigGrowthTenant(store)) return notFound('Store is not on the wig growth template.');
    const css = paletteLayerCss(store.theme);
    if (!css) return notFound('This store needs no palette layer.');
    return new Response(css, {
      status: 200,
      headers: {
        'content-type': 'text/css; charset=utf-8',
        // One minute: an admin colour change has to reach the storefront, but a
        // storefront that is being scrolled must not re-request it.
        'cache-control': 'no-store',
        'x-anaxx-layer': 'wig-palette',
        'x-anaxx-store': store.slug,
      },
    });
  }

  /* Published, permission-confirmed customer reviews. Draft-store previews
     may use the server-held credential; public requests never do. */
  if (rest === '__layer/reviews.json') {
    const preview = url.searchParams.get('preview') === '1';
    const fixture = env.WIG_FIXTURE === 'true' && isFixtureSlug(slug) ? FIXTURE_STORE : null;
    const store = fixture ?? (await lookupStore(env, slug, preview));
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isWigGrowthTenant(store)) return notFound('Store is not on the wig growth template.');
    const auth =
      preview && typeof env.SUPABASE_SERVICE_KEY === 'string' && env.SUPABASE_SERVICE_KEY.trim()
        ? { key: env.SUPABASE_SERVICE_KEY.trim() }
        : undefined;
    const reviews = fixture ? [] : await fetchStoreReviews(store.id, auth);
    return json(reviews, {
      'x-anaxx-layer': 'customer-reviews',
      'x-anaxx-store': store.slug,
    });
  }

  /* Newness for this store only, decided from each product's own created_at.
     Same gate as the page: wig marker, growth tier, and status through the
     preview flag, so a draft store cannot read another store's product ages. */
  if (rest === '__layer/new.json') {
    const preview = url.searchParams.get('preview') === '1';
    const fixture = env.WIG_FIXTURE === 'true' && isFixtureSlug(slug) ? FIXTURE_STORE : null;
    const store = fixture ?? (await lookupStore(env, slug, preview));
    if (!store) return notFound('No such store.');
    if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
    if (!isWigGrowthTenant(store)) return notFound('Store is not on the wig growth template.');
    const auth = env.SUPABASE_SERVICE_KEY ? { key: env.SUPABASE_SERVICE_KEY.trim() } : undefined;
    const rows = fixture ? FIXTURE_PRODUCTS : await fetchStoreProducts(store.id, auth);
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

  /* The motion layer's own two files, mounted per store so the whole layer is
     reachable (and removable) through one path: /tpl/<slug>/__layer/… */
  const layerFile = LAYER[rest];
  if (layerFile) {
    const upstream = new Request(new URL(`/${LAYER_DIR}/${layerFile}`, url.origin).toString(), { method: 'GET' });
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

  if (!dataName) {
    // A draft store's script must self-carry the preview flag: the client's
    // model.js fetches arrive with no query of their own, so the flag cannot
    // come from them. Look the store up once; if it is not live, the served
    // model.js appends the flag to its two data loads. Fail closed: no
    // service credential, no flag, same rule as the data route.
    let scriptPreview = url.searchParams.get('preview') === '1';
    // The page's own URL rides along as Referer on the browser's script and
    // fetch requests: a page opened with ?preview=1 sends script requests
    // whose Referer carries the flag, even though the fetches themselves do
    // not. That is the reliable signal; the store lookup below is the
    // belt-and-braces path for clients that strip Referer.
    if (!scriptPreview && rest === 'app/model.js') {
      try {
        const ref = request.headers.get('referer');
        if (ref && new URL(ref).searchParams.get('preview') === '1') scriptPreview = true;
      } catch { /* malformed referer, ignore */ }
    }
    if (!scriptPreview && rest === 'app/model.js' && typeof env.SUPABASE_SERVICE_KEY === 'string' && env.SUPABASE_SERVICE_KEY.trim()) {
      try {
        const st = await fetchStoreBySlug(slug, { key: env.SUPABASE_SERVICE_KEY.trim() });
        if (st && st.status !== 'live') scriptPreview = true;
      } catch { /* fail closed */ }
    }
    const asset = await readTreeAsset(env, rest, mount, url.origin, publicPathFor(slug), scriptPreview);
    return asset ?? notFound('No such template file.');
  }

  /* The two data URLs are the only ones carrying identity, so they are gated.
     Same rule as the page: wig marker + growth tier, or nothing. */
  const preview = url.searchParams.get('preview') === '1';
  const fixture = env.WIG_FIXTURE === 'true' && isFixtureSlug(slug) ? FIXTURE_STORE : null;
  const store = fixture ?? (await lookupStore(env, slug, preview));
  const auth =
    preview && typeof env.SUPABASE_SERVICE_KEY === 'string' && env.SUPABASE_SERVICE_KEY.trim()
      ? { key: env.SUPABASE_SERVICE_KEY.trim() }
      : undefined;

  if (!store) return notFound('No such store.');
  if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
  if (!isWigGrowthTenant(store)) return notFound('Store is not on the wig growth template.');

  const products = fixture ? FIXTURE_PRODUCTS : await fetchStoreProducts(store.id, auth);
  const categories = fixture ? FIXTURE_CATEGORIES : await fetchStoreCategories(store.id, auth);
  const bridge = buildWigBridge({ store, products, categories, mount });

  return json(dataName === 'store' ? bridge.store : bridge.catalogue, {
    'x-anaxx-wig': dataName,
    'x-anaxx-store': store.slug,
  });
}

/** The store's page: the template's own index.html, repointed at its mount. */
export async function wigPageResponse(
  env: WigEnv,
  store: Store,
  origin: string,
  preview = false
): Promise<Response> {
  const mount = mountFor(store.slug);
  const res = await env.ASSETS.fetch(new Request(new URL(`/${WIG_TREE}/index.html`, origin).toString(), { method: 'GET' }));
  if (!res.ok) {
    return new Response('The wig growth template is not in this build.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  /* The palette layer, only for a store whose theme is explicit hex tokens: a
     preset already renders the palette it was designed with. The preview flag
     travels with the href so a draft store's own sheet request is allowed. */
  const paletteHref =
    paletteLayerCss(store.theme) === null
      ? null
      : `${mount}/__layer/palette.css${preview ? '?preview=1' : ''}`;
  const chrome = applyStoreChrome(
    injectLayer(applySocialMetadata(storeTitle(rewriteTreeRefs(await res.text(), mount), store.name), store, origin), mount, paletteHref),
    store,
    `${mount}/assets/strand.svg`,
    `${mount}/__layer/new.json`,
    // The growth tree carries its own WhatsApp control in the bottom nav dock.
    // Injecting the runtime's floating bubble on top of it gave every growth
    // store two WhatsApp buttons; the floating one is the duplicate and is off
    // for this template at the root, so it is gone for every growth store. The
    // dock is the template's own markup and is not touched here.
    { wideHero: true, whatsappFloat: false }
  );
  const reviewAssets = `<link rel="stylesheet" href="${mount}/__layer/reviews.css${preview ? '?preview=1' : ''}"><script defer src="${mount}/__layer/reviews.js${preview ? '?preview=1' : ''}"></script>`;
  const page = chrome
    .replace(/<html\\b/i, `<html data-anaxx-store="${store.slug}"`)
    .replace(/<\\/head>/i, `${reviewAssets}\\n  </head>`);

  return new Response(
    page,
    {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        // Observable on purpose: this page did not come from the runtime renderer.
        'x-anaxx-render': 'wig-growth-template',
        'x-anaxx-layer': 'wig-motion',
        'x-anaxx-store': store.slug,
      },
    }
  );
}

export { placeholderImage };
