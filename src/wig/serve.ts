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

import { fetchStoreBySlug, fetchStoreCategories, fetchStoreProducts } from '../lib/api';
import { storeGate } from '../lib/gate';
import { isWigMaster, resolveTier } from '../lib/theme';
import type { Product, Store, StoreCategory } from '../lib/types';
import { buildWigBridge, placeholderImage, type WigBridgeOutput } from './bridge';
import { FIXTURE_CATEGORIES, FIXTURE_PRODUCTS, FIXTURE_STORE, isFixtureSlug } from './fixture';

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
  return text.replace(TREE_REF, `$1${mount}/$2/`);
}

const MOUNT_RE = /^\/tpl\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(.+)$/;

export function mountFor(slug: string): string {
  return `/tpl/${slug}`;
}

/**
 * The one recognition rule, in one place: the store opts in through its own
 * theme JSON (template marker) AND it is at growth tier. Anything else, however
 * close, keeps the runtime's existing render path.
 */
export function isWigGrowthTenant(store: Store): boolean {
  if (!isWigMaster(store.theme)) return false;
  const { tier } = resolveTier({ slug: store.slug, dbTier: store.tier });
  return tier === 'growth';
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
  origin: string
): Promise<Response | null> {
  if (!rest || rest.includes('..') || rest.startsWith('/')) return null;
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

  const text = await res.text();
  return new Response(rewriteTreeRefs(text, mount), { status: 200, headers });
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

  if (!dataName) {
    const asset = await readTreeAsset(env, rest, mount, url.origin);
    return asset ?? notFound('No such template file.');
  }

  /* The two data URLs are the only ones carrying identity, so they are gated.
     Same rule as the page: wig marker + growth tier, or nothing. */
  const preview = url.searchParams.get('preview') === '1';
  const fixture = env.WIG_FIXTURE === 'true' && isFixtureSlug(slug) ? FIXTURE_STORE : null;
  const store = fixture ?? (await fetchStoreBySlug(slug));

  if (!store) return notFound('No such store.');
  if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
  if (!isWigGrowthTenant(store)) return notFound('Store is not on the wig growth template.');

  const products = fixture ? FIXTURE_PRODUCTS : await fetchStoreProducts(store.id);
  const categories = fixture ? FIXTURE_CATEGORIES : await fetchStoreCategories(store.id);
  const bridge = buildWigBridge({ store, products, categories, mount });

  return json(dataName === 'store' ? bridge.store : bridge.catalogue, {
    'x-anaxx-wig': dataName,
    'x-anaxx-store': store.slug,
  });
}

/** The store's page: the template's own index.html, repointed at its mount. */
export async function wigPageResponse(env: WigEnv, store: Store, origin: string): Promise<Response> {
  const mount = mountFor(store.slug);
  const res = await env.ASSETS.fetch(new Request(new URL(`/${WIG_TREE}/index.html`, origin).toString(), { method: 'GET' }));
  if (!res.ok) {
    return new Response('The wig growth template is not in this build.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  return new Response(rewriteTreeRefs(await res.text(), mount), {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      // Observable on purpose: this page did not come from the runtime renderer.
      'x-anaxx-render': 'wig-growth-template',
      'x-anaxx-store': store.slug,
    },
  });
}

export { placeholderImage };
