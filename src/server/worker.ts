/**
 * The whole runtime: one Worker, one build, every store.
 *
 * Every request is resolved to a tenant, the tenant is read from Postgres, the
 * publishing gate is applied, and only then is the catalogue read and rendered
 * on the server. There is no per-store bundle and no per-store deploy: a new
 * store is a row.
 *
 * Credentials: public traffic always uses the publishable (anon) key, which
 * RLS limits to live stores. A request that resolved with ?preview=1 may use
 * the service credential held in the Cloudflare Pages secret
 * SUPABASE_SERVICE_KEY, because public.stores has one anon read policy
 * requiring status='live' and a draft row is otherwise invisible. The secret
 * is read from env in this file only; it never reaches the browser, and the
 * gate below still decides whether anything is rendered.
 *
 * Cloudflare Pages "advanced mode": this file is bundled to dist/_worker.js and
 * static files are served through env.ASSETS.
 */

import { BASE_DOMAINS, PATH_PREFIX, PRODUCT_LIMIT, QUERY_PREVIEW, QUERY_STORE } from '../config/runtime';
import { fetchStoreBySlug, fetchStoreCategories, fetchStoreProducts, fetchStoreReviews, HttpError, restGet } from '../lib/api';
import { resolveTenant, type Resolution, type Tier } from '../lib/resolve';
import {
  featuresForTier,
  isSkinGrowth,
  isSkinStarter,
  isWigMaster,
  isWigStarter,
  resolveTier,
  tierFromMap,
} from '../lib/theme';
import { buildViewModel, isDemoStore } from '../lib/view-model';
import { isWigGrowthTenant, wigPageResponse, wigRoute } from '../wig/serve';
import {
  isWigStarterTenant,
  wigStarterPageResponse,
  wigStarterWishlistResponse,
  wigStarterCartResponse,
  wigStarterRoute,
} from '../wig/starter';
import { isSkinGrowthTenant, skinGrowthPageResponse, skinGrowthRoute } from '../wig/skin';
import { isSkinStarterTenant, skinStarterPageResponse, skinStarterRoute } from '../wig/skin-starter';
import { FIXTURE_SLUG, FIXTURE_STORE } from '../wig/fixture';
import { esc } from '../render/markup';
import {
  documentShell,
  errorPage,
  indexPage,
  missingStorePage,
  previewBanner,
  productNotFoundPage,
  unavailableStorePage,
  type IndexRow,
} from '../render/document';
import { collection, productBody, storeBody } from '../render/markup';
import { errorMarkup, skeletonMarkup } from '../render/skeleton';
import type { Store } from '../lib/types';
import { storeGate } from '../lib/gate';
import { locateProduct } from '../lib/view-model';
import type { ProductView } from '../lib/view-model';
import { aboutPath, cartPath, categoriesPath, categoryPath, contactPath, productHref, shopPath, storeHref } from '../lib/paths';

export interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  /** Cloudflare Pages secret. Present only when configured; never emitted. */
  SUPABASE_SERVICE_KEY?: string;
  /** Local preview only (scripts/_preview.mjs). Serves the wig fixture store. */
  WIG_FIXTURE?: string;
}

const STATIC = [/^\/assets\//, /^\/wig-layer\//, /^\/robots\.txt$/, /^\/sitemap\.xml$/, /^\/favicon\.(svg|ico)$/, /^\/_headers$/];

/** Store row cache, per isolate. Short: an edit in the database shows up fast. */
const STORE_TTL_MS = 30_000;
const storeCache = new Map<string, { at: number; store: Store | null }>();

function now(): number {
  return Date.now();
}

/**
 * The one place the preview credential is selected.
 *
 * Returns the service key for a preview request when the deployment holds one,
 * and undefined (publishable key) for everything else. A preview request on a
 * deployment with no secret stays on the publishable key: drafts then simply
 * remain invisible, so this fails closed rather than open.
 */
export function previewCredential(
  preview: boolean,
  env: Pick<Env, 'SUPABASE_SERVICE_KEY'>
): string | undefined {
  if (!preview) return undefined;
  const key = typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
  if (!key) return undefined;
  return key;
}

/* ── small helpers ────────────────────────────────────────────────────── */

const HTML = 'text/html; charset=utf-8';

function html(body: string, status: number, extra: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: {
      'content-type': HTML,
      // Short edge TTL: an admin edit (e.g. whatsapp_number) must show up in
      // seconds. 30s + 120s of stale-while-revalidate meant a phone shopper
      // could keep the old number for over two minutes after saving.
      'cache-control': 'public, max-age=0, s-maxage=10, stale-while-revalidate=20',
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

/**
 * Read the store row. Public reads are cached per isolate; a preview read is
 * never cached, because it can see rows an anon read can never produce and we
 * do not want a draft row to sit in a cache that public traffic also reads.
 */
async function getStore(
  slug: string,
  key?: string
): Promise<{ store: Store | null; cached: boolean }> {
  if (!key) {
    const cached = storeCacheGet(slug);
    if (cached.hit) return { store: cached.store, cached: true };
  }
  let store = await fetchStoreBySlug(slug, key ? { key } : undefined);
  if (!key) storeCacheSet(slug, store);
  return { store, cached: false };
}

function tierOf(store: Store): { tier: Tier; source: string } {
  if (store.tier === 'starter' || store.tier === 'growth') {
    return { tier: store.tier, source: 'database' };
  }
  return { tier: tierFromMap(store.slug), source: 'tier-map' };
}

/* ── SEO ──────────────────────────────────────────────────────────────── */

function storeSocialSettings(store: Store): { title: string; description: string; image: string } {
  let raw: unknown = store.theme;
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { raw = {}; }
  }
  const theme = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    title: typeof theme.social_title === 'string' ? theme.social_title.trim().slice(0, 120) : '',
    description: typeof theme.social_description === 'string' ? theme.social_description.trim().slice(0, 300) : '',
    image: typeof theme.social_image_url === 'string' ? theme.social_image_url.trim() : '',
  };
}

function seoFor(store: Store, vm: ReturnType<typeof buildViewModel>, base: string) {
  const social = storeSocialSettings(store);
  const tagline = (store.tagline || '').trim();
  const defaultTitle = tagline ? store.name + ' · ' + tagline : store.name;
  const title = social.title || defaultTitle;
  const counts = `${vm.counts.products} ${vm.counts.products === 1 ? 'piece' : 'pieces'} across ${
    vm.counts.categories
  } ${vm.counts.categories === 1 ? 'category' : 'categories'}`;
  const defaultDescription = [tagline, counts, 'Order on WhatsApp, priced in ' + vm.currency + '.']
    .filter(Boolean)
    .join(' ')
    .slice(0, 300);
  const description = social.description || defaultDescription;
  const canonical = vm.preview
    ? `${base}/s/${store.slug}?store=${store.slug}&preview=1`
    : `${base}/s/${store.slug}`;
  return {
    title: title.slice(0, 120),
    description,
    canonical,
    image: social.image
      ? absolute(social.image, base, store.logo_url)
      : vm.seo.ogImage
        ? absolute(vm.seo.ogImage, base, store.logo_url)
        : store.logo_url
          ? absolute(store.logo_url, base, store.logo_url)
          : null,
    robots: vm.preview || vm.status !== 'live' ? 'noindex, nofollow' : 'index, follow',
  };
}

/** Relative logo/image URLs are resolved against the store's own host. */
/**
 * Per-product SEO. The title names the piece and the store, the description is
 * the piece's own words when it has any, and a preview page stays noindex so a
 * draft never gets indexed.
 */
function seoForProduct(
  store: Store,
  vm: ReturnType<typeof buildViewModel>,
  p: ProductView,
  base: string
) {
  const priceText = p.priced ? p.priceLabel : 'Price on request';
  const own = (p.description || '').trim().replace(/\s+/g, ' ');
  const fallback = `${p.name} in ${p.category} at ${store.name}. ${priceText}. Order on WhatsApp.`;
  const description = (own ? own.slice(0, 220) : fallback).slice(0, 300);
  const path = productHref(store.slug, p.id, false);
  return {
    title: `${p.name} · ${store.name}`.slice(0, 120),
    description,
    canonical: vm.preview ? `${base}${path}?preview=1` : `${base}${path}`,
    image: p.image
      ? absolute(p.image, base, store.logo_url)
      : storeSocialSettings(store).image
        ? absolute(storeSocialSettings(store).image, base, store.logo_url)
        : vm.seo.ogImage
          ? absolute(vm.seo.ogImage, base, store.logo_url)
          : store.logo_url
            ? absolute(store.logo_url, base, store.logo_url)
            : null,
    robots: vm.preview || vm.status !== 'live' ? 'noindex, nofollow' : 'index, follow',
  };
}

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
  env: Env,
  res: Resolution,
  url: URL,
  partial: boolean,
  key?: string
): Promise<Response> {
  const slug = res.slug as string;
  const started = now();

  /* 1. resolve the tenant (slug) */
  const { store, cached } = await getStore(slug, key);

  if (!store) {
    if (partial) return htmlNoStore('', 404);
    return htmlNoStore(missingStorePage(slug, res.preview), 404);
  }

  /* 2. gate on status, with the preview flag, BEFORE any product query */
  const gate = storeGate(store.status, res.preview);
  if (!gate.allow) {
    // No catalogue read has happened at this point, by construction. A draft
    // store without ?preview=1 never reaches fetchStoreProducts.
    if (partial) return htmlNoStore('', 404, { 'x-anaxx-products': 'skipped' });
    return htmlNoStore(unavailableStorePage(store.name, gate.status, isDemoStore(store)), 404, {
      'x-anaxx-status': gate.status,
      'x-anaxx-products': 'skipped',
    });
  }

  /* 3. the wig growth master template renders this store, file for file.
     Recognition is the single rule in src/wig/serve.ts: the tree's template
     marker in the store's theme AND growth tier. The template routes in memory
     (it never touches history or the URL), so its landing page is the whole
     storefront; every other store, and every other store's pages, keep the
     runtime path below, untouched. */
  if (isWigGrowthTenant(store)) {
    // The template's own client router owns every path under the store
    // (/, /shop, /product/<slug>, /collections, /cart …), so every request for
    // a wig-growth tenant gets the template's shell and the router decides.
    return await wigPageResponse(env, store, url.origin, url.searchParams.get(QUERY_PREVIEW) === '1');
  }

  /* 3b. the wig STARTER template, same file-for-file contract, its own marker
     and starter tier only (src/wig/starter.ts). Its compiled router also owns
     every path under the store, so every request gets the template's shell and
     its own router decides. Growth never reaches this branch, and a starter
     store without the starter marker keeps the runtime path below. */
  if (isWigStarterTenant(store)) {
    // The starter's compiled router has no wishlist route; this one path is
    // served as its own page so a saved piece has a real URL to live at.
    if (/\/wishlist\/?$/.test(url.pathname)) {
      return await wigStarterWishlistResponse(env, store, url.origin, url.searchParams.get(QUERY_PREVIEW) === '1');
    }
    // …and no cart route either: the bag is a drawer, so /cart used to fall
    // through to the template's NotFound ("404 This page has moved on") with
    // the header badge still counting. Same own-page treatment.
    if (/\/cart\/?$/.test(url.pathname)) {
      return await wigStarterCartResponse(env, store, url.origin, url.searchParams.get(QUERY_PREVIEW) === '1');
    }
    return await wigStarterPageResponse(env, store, url.origin, url.searchParams.get(QUERY_PREVIEW) === '1');
  }

  /* 3c. the SKINCARE GROWTH master template, same file-for-file contract, its
     own marker and growth tier only (src/wig/skin.ts). Its compiled router owns
     every path under the store, so every request gets the template's shell and
     its own router decides. It is checked after the wig rules, so no wig store
     can reach it and a skincare store without the marker keeps the runtime. */
  if (isSkinGrowthTenant(store)) {
    return await skinGrowthPageResponse(env, store, url.origin, url.searchParams.get(QUERY_PREVIEW) === '1');
  }

  /* 3d. the SKINCARE STARTER template, same contract, its own marker and starter
     tier only (src/wig/skin-starter.ts). Its compiled router owns every path
     under the store, so every request gets the template's shell. Checked after
     the growth rules, so no growth store can reach it. */
  if (isSkinStarterTenant(store)) {
    return await skinStarterPageResponse(env, store, url.origin, url.searchParams.get(QUERY_PREVIEW) === '1');
  }

  /* A recognized master marker with the wrong package tier must never fall
     through to the generic renderer. That looked like a template reverting
     after a design save, but was actually an invalid marker/tier combination. */
  const requiredTemplateTier = isWigStarter(store.theme) || isSkinStarter(store.theme)
    ? 'starter'
    : isWigMaster(store.theme) || isSkinGrowth(store.theme)
      ? 'growth'
      : null;
  const assignedTier = resolveTier({ slug: store.slug, dbTier: store.tier }).tier;
  if (requiredTemplateTier && assignedTier !== requiredTemplateTier) {
    return new Response(
      `Store template configuration error: this template requires the ${requiredTemplateTier} package, but this store is assigned to ${assignedTier}.`,
      {
        status: 409,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'no-store',
          'x-anaxx-template-error': 'tier-mismatch',
          'x-anaxx-required-tier': requiredTemplateTier,
          'x-anaxx-store': store.slug,
        },
      }
    );
  }

  /* 4. only now read the catalogue */
  const products = await fetchStoreProducts(store.id, key ? { key } : undefined);
  /* The store's own category list (migration_011). Optional: when the table is
     absent this comes back empty and the view model derives categories from the
     products, which is what the storefront did before the migration. */
  const categories = await fetchStoreCategories(store.id, key ? { key } : undefined);
  const vm = buildViewModel(store, products, { resolution: res, categories });
  const base = `https://${BASE_DOMAINS[0]}`;
  const seo = seoFor(store, vm, base);

  // /about exists only when the owner wrote about copy: no empty page, no link.
  // Check this before tier redirects so an unwritten page is consistently 404,
  // rather than looking like a valid growth-only page on a starter store.
  if (res.page === 'about' && !vm.about) {
    return htmlNoStore(
      productNotFoundPage(store.name, storeHref(store.slug, res.preview), isDemoStore(store)),
      404,
      { 'x-anaxx-store': store.slug, 'x-anaxx-product': 'missing' }
    );
  }

  /* Growth-only routes. The single documented rule: on a starter store every
     growth path is a 302 back to its landing page (never a 404), so an old
     link, a shared URL or a guess lands somewhere real. The tier marker is the
     one already in use (stores.tier via featuresForTier/resolveTier). */
  // Starter: /shop and /cart are real supporting routes now (a shared link or a
  // cart button must not go nowhere). Categories pages stay growth-only, so
  // /categories and /c/<cat> keep the documented 302 back to the landing.
  const starterSupporting = res.page === 'shop' || res.page === 'cart';
  if (res.page && vm.tier !== 'growth' && !starterSupporting) {
    return new Response(null, {
      status: 302,
      headers: { location: storeHref(store.slug, res.preview), 'cache-control': 'no-store' },
    });
  }
  // A growth page is its own canonical URL; the landing page keeps the store's.
  if (res.page && (vm.tier === 'growth' || starterSupporting)) {
    const path =
      res.page === 'shop'
        ? shopPath(store.slug)
        : res.page === 'categories'
          ? categoriesPath(store.slug)
          : res.page === 'cart'
            ? cartPath(store.slug)
            : res.page === 'about'
              ? aboutPath(store.slug)
              : res.page === 'contact'
                ? contactPath(store.slug)
                : categoryPath(store.slug, res.categorySlug ?? '');
    seo.canonical = `${base}${path}`;
    const pageName =
      vm.categoryTitle ??
      (res.page === 'shop'
        ? 'Shop'
        : res.page === 'categories'
          ? 'Categories'
          : res.page === 'cart'
            ? 'Cart'
            : res.page === 'about'
              ? 'About'
              : 'Contact');
    seo.title = `${pageName} · ${store.name}`.slice(0, 120);
  }

  if (partial) {
    // The client retry path: the page body only, no chrome.
    return new Response(storeBody(vm), {
      status: 200,
      headers: { 'content-type': HTML, 'cache-control': 'no-store', 'x-anaxx-products': 'fetched' },
    });
  }

  /* 4. a product path is a filter on this store's own rows. An id that is not
     here (including another store's id) is a 404, never a cross-tenant read. */
  if (res.productId) {
    const product = locateProduct(vm, res.productId);
    if (!product || !vm.features.productPage) {
      return htmlNoStore(
        productNotFoundPage(store.name, storeHref(store.slug, res.preview), isDemoStore(store)),
        404,
        {
          'x-anaxx-product': 'missing',
          'x-anaxx-store': store.slug,
          'x-anaxx-products': 'fetched',
        }
      );
    }
    const page = documentShell({
      seo: seoForProduct(store, vm, product, base),
      theme: vm.theme,
      body: productBody(vm, product),
      demo: vm.demo,
      banner: res.preview
        ? previewBanner(`product · ${esc(product.name)} · ${esc(store.slug)} · ${esc(vm.tier)}`)
        : undefined,
      preview: res.preview,
      status: 'ok',
      tier: vm.tier,
    });
    return (res.preview ? htmlNoStore : html)(page, 200, {
      'x-anaxx-store': store.slug,
      'x-anaxx-product': product.id,
      'x-anaxx-tier': vm.tier,
      'x-anaxx-source': res.source,
      'x-anaxx-products': 'fetched',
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
    demo: vm.demo,
    banner,
    preview: res.preview,
    status: products.length ? 'ok' : 'empty',
    tier: vm.tier,
    templates: { skeleton: skeletonMarkup(4), error: errorMarkup('The catalogue did not load.', store.slug) },
  });

  const ms = now() - started;
  // A preview response is per-request: never let an edge cache hand it to
  // anyone else or serve a stale copy over a fresh deploy.
  return (res.preview ? htmlNoStore : html)(body, 200, {
    'x-anaxx-store': store.slug,
    'x-anaxx-tier': vm.tier,
    'x-anaxx-tier-source': vm.tierSource,
    'x-anaxx-source': res.source,
    'x-anaxx-cache': cached ? 'hit' : 'miss',
    'x-anaxx-products': 'fetched',
    'x-anaxx-credential': key ? 'preview-service' : 'publishable',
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

    const reviewMatch = /^\/__anaxx\/reviews\/([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/.exec(pathname);
    if (reviewMatch) {
      const slug = reviewMatch[1];
      const preview = searchParams.get('preview') === '1';
      const key = previewCredential(preview, env);
      const store = await fetchStoreBySlug(slug, key ? { key } : undefined);
      if (!store || !storeGate(store.status, preview).allow) {
        return new Response('[]', { status: 404, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
      }
      const reviews = await fetchStoreReviews(store.id, key ? { key } : undefined);
      return new Response(JSON.stringify(reviews), {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-anaxx-layer': 'customer-reviews', 'x-anaxx-store': slug },
      });
    }

    if (STATIC.some((re) => re.test(pathname))) {
      return env.ASSETS.fetch(request);
    }

    /* Wig Growth master template. /tpl/<slug>/… is the mounted copy of the
       approved files plus the two data URLs the template itself fetches; it
       returns null for every other path, so nothing below changes for any
       store or for the runtime's own assets. */
    const wig = await wigRoute(request, url, env);
    if (wig) return wig;

    /* Wig Starter template. /tpl-starter/<slug>/… is its own namespace: the
       mounted copy of the approved files, the generated per-store config, the
       runtime's catalogue bridge and the shared motion layer. Returns null for
       every other path, so nothing below changes. */
    const wigStarter = await wigStarterRoute(request, url, env);
    if (wigStarter) return wigStarter;

    /* Skincare Growth master template. /tpl-skin/<slug>/... is its own
       namespace: the mounted copy of the approved build, the in-memory
       per-store rewrite of its bundle, and the runtime's catalogue bridge.
       Returns null for every other path. */
    const skin = await skinGrowthRoute(request, url, env);
    if (skin) return skin;

    /* Skincare Starter template. /tpl-skin-starter/<slug>/... is its own
       namespace: the mounted copy of the approved build plus the in-memory
       per-store rewrite. Returns null for every other path. */
    const skinStarter = await skinStarterRoute(request, url, env);
    if (skinStarter) return skinStarter;

    /* Local preview only (WIG_FIXTURE=true): the fixture store has no database
       row. The template routes from location.pathname (React Router), so it
       renders its own route table at a store's host root; the fixture is
       therefore served on its own subdomain, exactly like a real store, with
       /s/<slug> kept as an alias for path-based previews. */
    const fixturePath = `/s/${FIXTURE_SLUG}`;
    const fixtureHost =
      env.WIG_FIXTURE === 'true' &&
      (url.hostname === `${FIXTURE_SLUG}.localhost` ||
        url.hostname.startsWith(`${FIXTURE_SLUG}.localhost:`) ||
        url.hostname.startsWith(`${FIXTURE_SLUG}.`));
    if (
      env.WIG_FIXTURE === 'true' &&
      (fixtureHost ||
        pathname === fixturePath ||
        pathname.startsWith(`${fixturePath}/`) ||
        searchParams.get(QUERY_STORE) === FIXTURE_SLUG)
    ) {
      return await wigPageResponse(env, FIXTURE_STORE, url.origin, url.searchParams.get(QUERY_PREVIEW) === '1');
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

      if (res.slug) {
        // The credential decision is made here, once, from the resolved request.
        const key = previewCredential(res.preview, env);
        return await renderStore(request, env, res, url, partial, key);
      }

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
