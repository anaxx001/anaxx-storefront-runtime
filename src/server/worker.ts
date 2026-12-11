/**
 * The whole runtime: one Worker, one build, every store.
 *
 * Every request is resolved to a tenant, the tenant is read from Postgres with
 * the publishable key, and the page is rendered on the server. There is no
 * per-store bundle and no per-store deploy: a new store is a row.
 *
 * Cloudflare Pages "advanced mode": this file is bundled to dist/_worker.js and
 * static files are served through env.ASSETS.
 */

import { BASE_DOMAINS, PATH_PREFIX, PRODUCT_LIMIT, QUERY_PREVIEW, QUERY_STORE } from '../config/runtime';
import { fetchStoreBySlug, fetchStoreProducts, HttpError, restGet } from '../lib/api';
import { resolveTenant, type Resolution, type Tier } from '../lib/resolve';
import { featuresForTier, tierFromMap } from '../lib/theme';
import { buildViewModel } from '../lib/view-model';
import { esc } from '../render/markup';
import {
  documentShell,
  errorPage,
  indexPage,
  missingStorePage,
  previewBanner,
  unavailableStorePage,
  type IndexRow,
} from '../render/document';
import { collection, storeBody } from '../render/markup';
import { errorMarkup, skeletonMarkup } from '../render/skeleton';
import type { Store } from '../lib/types';
import { storeGate } from '../lib/gate';

export interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
}

const STATIC = [/^\/assets\//, /^\/robots\.txt$/, /^\/sitemap\.xml$/, /^\/favicon\.(svg|ico)$/, /^\/_headers$/];

/** Store row cache, per isolate. Short: an edit in the database shows up fast. */
const STORE_TTL_MS = 30_000;
const storeCache = new Map<string, { at: number; store: Store | null }>();

function now(): number {
  return Date.now();
}

/* ── small helpers ────────────────────────────────────────────────────── */

const HTML = 'text/html; charset=utf-8';

function html(body: string, status: number, extra: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: {
      'content-type': HTML,
      'cache-control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=120',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      ...extra,
    },
  });
}

/** Never cached: error and unavailable states. */
function htmlNoStore(body: string, status: number, extra: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { 'content-type': HTML, 'cache-control': 'no-store', ...extra },
  });
}

function requestUrl(request: Request): URL {
  return new URL(request.url);
}

function storeCacheGet(slug: string): { hit: boolean; store: Store | null } {
  const row = storeCache.get(slug);
  if (!row) return { hit: false, store: null };
  if (now() - row.at > STORE_TTL_MS) {
    storeCache.delete(slug);
    return { hit: false, store: null };
  }
  return { hit: true, store: row.store };
}

function storeCacheSet(slug: string, store: Store | null): void {
  if (storeCache.size > 500) storeCache.clear();
  storeCache.set(slug, { at: now(), store });
}

async function getStore(slug: string): Promise<{ store: Store | null; cached: boolean }> {
  const cached = storeCacheGet(slug);
  if (cached.hit) return { store: cached.store, cached: true };
  const store = await fetchStoreBySlug(slug);
  storeCacheSet(slug, store);
  return { store, cached: false };
}

function tierOf(store: Store): { tier: Tier; source: string } {
  if (store.tier === 'starter' || store.tier === 'growth') {
    return { tier: store.tier, source: 'database' };
  }
  return { tier: tierFromMap(store.slug), source: 'tier-map' };
}

/* ── SEO ──────────────────────────────────────────────────────────────── */

function seoFor(store: Store, vm: ReturnType<typeof buildViewModel>, base: string) {
  const tagline = (store.tagline || '').trim();
  const title = tagline ? `${store.name} · ${tagline}` : store.name;
  const counts = `${vm.counts.products} ${vm.counts.products === 1 ? 'piece' : 'pieces'} across ${
    vm.counts.categories
  } ${vm.counts.categories === 1 ? 'category' : 'categories'}`;
  const description = [tagline, counts, `Order on WhatsApp, priced in ${vm.currency}.`]
    .filter(Boolean)
    .join(' ')
    .slice(0, 300);
  const canonical = vm.preview
    ? `${base}/s/${store.slug}?store=${store.slug}&preview=1`
    : `${base}/s/${store.slug}`;
  return {
    title: title.slice(0, 120),
    description,
    canonical,
    image: vm.seo.ogImage ? absolute(vm.seo.ogImage, base, store.logo_url) : null,
    robots: vm.preview || vm.status !== 'live' ? 'noindex, nofollow' : 'index, follow',
  };
}

/** Relative logo/image URLs are resolved against the store's own host. */
function absolute(url: string, _base: string, logo: string | null): string {
  if (/^https?:\/\//i.test(url)) return url;
  const hostHint = logo && /^https?:\/\//i.test(logo) ? logo : null;
  if (hostHint) {
    try {
      return new URL(url, hostHint).toString();
    } catch {
      return url;
    }
  }
  return url;
}

/* ── store page ───────────────────────────────────────────────────────── */

async function renderStore(
  request: Request,
  res: Resolution,
  url: URL,
  partial: boolean
): Promise<Response> {
  const slug = res.slug as string;
  const started = now();
  const { store, cached } = await getStore(slug);

  if (!store) {
    if (partial) return htmlNoStore('', 404);
    return htmlNoStore(missingStorePage(slug, res.preview), 404);
  }

  // Only a live store renders publicly. Draft, archived and missing-status rows
  // are refused; ?preview=1 is the one explicit way through, and it fails closed
  // when the row arrives without a usable status.
  const gate = storeGate(store.status, res.preview);
  if (!gate.allow) {
    if (partial) return htmlNoStore('', 403);
    return htmlNoStore(unavailableStorePage(store.name, gate.status), 403, {
      'x-anaxx-status': gate.status,
    });
  }

  const products = await fetchStoreProducts(store.id);
  const vm = buildViewModel(store, products, { resolution: res });
  const base = `https://${BASE_DOMAINS[0]}`;
  const seo = seoFor(store, vm, base);

  if (partial) {
    // The client retry path: the page body only, no chrome.
    return new Response(storeBody(vm), {
      status: 200,
      headers: { 'content-type': HTML, 'cache-control': 'no-store' },
    });
  }

  const banner = res.preview
    ? previewBanner(
        `${esc(store.slug)} · ${esc(vm.tier)} · ${products.length} ${
          products.length === 1 ? 'piece' : 'pieces'
        } · ${vm.whatsapp.number ? 'live data' : 'no WhatsApp number'}`
      )
    : undefined;

  const body = documentShell({
    seo,
    theme: vm.theme,
    body: storeBody(vm),
    banner,
    preview: res.preview,
    status: products.length ? 'ok' : 'empty',
    templates: { skeleton: skeletonMarkup(4), error: errorMarkup('The catalogue did not load.', store.slug) },
  });

  const ms = now() - started;
  return html(body, 200, {
    'x-anaxx-store': store.slug,
    'x-anaxx-tier': vm.tier,
    'x-anaxx-tier-source': vm.tierSource,
    'x-anaxx-source': res.source,
    'x-anaxx-cache': cached ? 'hit' : 'miss',
    'server-timing': `render;dur=${ms};desc="tenant+db+render"`,
  });
}

/* ── index ────────────────────────────────────────────────────────────── */

interface IndexStore {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  currency: string | null;
}

let indexCache: { at: number; rows: IndexStore[] } | null = null;

async function liveStores(): Promise<IndexStore[]> {
  if (indexCache && now() - indexCache.at < 60_000) return indexCache.rows;
  const { data } = await restGet<IndexStore[]>(
    'stores?select=id,slug,name,tagline,currency,status&status=eq.live&order=slug.asc&limit=50'
  );
  indexCache = { at: now(), rows: data };
  return data;
}

/** Counts for the index: one query for every listed store, not one per store. */
async function productCounts(ids: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (!ids.length) return counts;
  const filter = ids.map((id) => encodeURIComponent(id)).join(',');
  const { data } = await restGet<Array<{ store_id: string }>>(
    `store_products?select=store_id&is_visible=eq.true&store_id=in.(${filter})&limit=${PRODUCT_LIMIT * 4}`
  );
  for (const row of data) counts.set(row.store_id, (counts.get(row.store_id) ?? 0) + 1);
  return counts;
}

async function renderIndex(url: URL, preview: boolean): Promise<Response> {
  const stores = await liveStores();
  const counts = await productCounts(stores.map((s) => s.id));
  const rows: IndexRow[] = stores.map((s) => ({
    slug: s.slug,
    name: s.name,
    tagline: s.tagline,
    tier: tierFromMap(s.slug),
    products: counts.get(s.id) ?? 0,
  }));
  const banner = preview ? previewBanner('store index') : undefined;
  return html(indexPage(rows, { preview, banner }), 200);
}

/* ── router ───────────────────────────────────────────────────────────── */

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = requestUrl(request);
    const { pathname, searchParams } = url;

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }

    if (STATIC.some((re) => re.test(pathname))) {
      return env.ASSETS.fetch(request);
    }

    // Local dev / tests: http://localhost:8788 behaves like the base domain.
    const hostname = url.hostname === 'localhost' || url.hostname === '127.0.0.1' ? BASE_DOMAINS[0] : url.hostname;

    const res = resolveTenant({ hostname, pathname, search: url.search });

    try {
      const partial = searchParams.get('partial') === 'body';

      if (res.malformed) {
        return htmlNoStore(missingStorePage(res.rejectedSlug ?? null, res.preview), 404, {
          'x-anaxx-resolve': res.reason ?? 'malformed',
        });
      }

      if (res.slug) return await renderStore(request, res, url, partial);

      // No tenant: the index, or anything else is a 404.
      if (pathname === '/' || pathname === '') {
        if (searchParams.has(QUERY_STORE) || searchParams.has(QUERY_PREVIEW)) {
          return htmlNoStore(missingStorePage(searchParams.get(QUERY_STORE), true), 404);
        }
        return await renderIndex(url, false);
      }

      return htmlNoStore(missingStorePage(null, false), 404);
    } catch (err) {
      const message =
        err instanceof HttpError
          ? `The store database answered ${err.status}.`
          : 'The server could not finish reading the store.';
      const status = err instanceof HttpError ? 502 : 500;
      const body = errorPage(message, res.slug);
      return htmlNoStore(body, status, { 'x-anaxx-error': '1', 'retry-after': '2' });
    }
  },
};

export { collection, skeletonMarkup };
