import {
  BASE_DOMAINS,
  PATH_PREFIX,
  QUERY_PREVIEW,
  QUERY_STORE,
  QUERY_TIER,
} from '../config/runtime';

export type TenantSource = 'path' | 'subdomain' | 'query' | 'none';
export type Tier = 'starter' | 'growth';

/**
 * The growth-only pages. A starter store never has them: the worker redirects
 * any of these paths back to the landing page (documented, single rule).
 */
export type StorePage = 'shop' | 'categories' | 'cart' | 'category' | 'about' | 'contact';

export interface TenantInput {
  hostname: string;
  pathname: string;
  search: string;
}

export interface Resolution {
  /** Validated store slug, or null when nothing usable was found. */
  slug: string | null;
  /** Where the slug came from. */
  source: TenantSource;
  /** true only when ?preview=1 — unlocks draft stores, banner and tier override. */
  preview: boolean;
  /** Explicit ?tier=… override. Ignored unless preview. */
  tierOverride: Tier | null;
  /** Host to use for canonical/absolute URLs (port and case normalised). */
  host: string;
  /** Set when the request named a store but the input was not a valid slug. */
  malformed: boolean;
  /** Human-readable note for the missing-store page. */
  reason: 'no-tenant' | 'malformed-slug' | 'unknown-store' | null;
  /** Slug that was rejected by validation, for diagnostics. */
  rejectedSlug?: string;
  /**
   * Product id from /s/<slug>/p/<productId>, or null on a store page.
   * It is a *filter* on the store's own catalogue, never a global lookup:
   * a product that is not in this store's rows is a 404.
   */
  productId?: string | null;
  /** Growth page requested by the path (/shop, /categories, /cart, /c/<cat>). */
  page?: StorePage | null;
  /** Category slug from /s/<slug>/c/<categorySlug>, only when page==='category'. */
  categorySlug?: string | null;
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_MAX = 63;

/** Reserved first labels that must never be treated as a store. */
const RESERVED = new Set([
  'www',
  'api',
  'app',
  'preview',
  'static',
  'assets',
  'admin',
  'dashboard',
  'docs',
]);

/** Lowercase, drop port, drop trailing dot. */
export function normaliseHostname(raw: string): string {
  if (typeof raw !== 'string') return '';
  let host = raw.trim().toLowerCase();
  if (host.startsWith('[')) return ''; // IPv6 literal: no tenant
  // Trailing dot is an FQDN root marker and may sit after the port, so strip
  // it first, then the port, then any dot left over.
  host = host.replace(/\.+$/, '');
  const colon = host.lastIndexOf(':');
  if (colon > -1 && /^\d+$/.test(host.slice(colon + 1))) host = host.slice(0, colon);
  host = host.replace(/\.+$/, '');
  return host;
}

const HOSTNAME_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;

export function isValidHostname(host: string): boolean {
  return host.length > 0 && host.length <= 253 && HOSTNAME_RE.test(host);
}

export function normaliseSlug(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const slug = raw.trim().toLowerCase();
  if (!slug || slug.length > SLUG_MAX) return null;
  if (!SLUG_RE.test(slug)) return null;
  return slug;
}

export function slugIsValid(slug: string | null | undefined): boolean {
  return normaliseSlug(slug) !== null;
}

/**
 * A subdomain whose only job is to prove the host is a deploy preview
 * (Cloudflare serves `<hash>.<project>.pages.dev`). Those hosts carry no
 * tenant, so we treat them as "no tenant" rather than as a store slug.
 */
function tenantLabel(host: string): string | null {
  // `.localhost` is the one namespace a browser resolves locally, so it is the
  // dev equivalent of `<slug>.<base>` and cannot be spoofed from the internet.
  const bases = [...BASE_DOMAINS, 'localhost'];
  for (const base of bases) {
    if (host === base) return null;
    if (host.endsWith('.' + base)) {
      const left = host.slice(0, host.length - base.length - 1);
      if (!left || left.includes('.')) return null;
      if (RESERVED.has(left)) return null;
      return left;
    }
  }
  return null;
}

function pathSlug(pathname: string): { slug: string | null; tried: boolean; rejected?: string } {
  if (!pathname.startsWith(PATH_PREFIX)) return { slug: null, tried: false };
  const rest = pathname.slice(PATH_PREFIX.length);
  // Only /s/<slug> and /s/<slug>/ are tenants in Phase 1. Deeper paths belong
  // to the client router and keep resolving the same store.
  const first = rest.split('/')[0];
  if (!first) return { slug: null, tried: true, rejected: '' };
  let decoded = first;
  try {
    decoded = decodeURIComponent(first);
  } catch {
    return { slug: null, tried: true, rejected: first };
  }
  // Reject anything that still looks percent-encoded or contains spaces.
  if (/%[0-9a-f]{2}/i.test(decoded) || /\s/.test(decoded)) {
    return { slug: null, tried: true, rejected: decoded };
  }
  const slug = normaliseSlug(decoded);
  return { slug, tried: true, rejected: slug ? undefined : decoded };
}

const PRODUCT_SEGMENT = 'p';
export const PRODUCT_ID_MAX = 120;

/**
 * Product id from the tail of /s/<slug>/p/<id>. Anything else in the tail
 * (a stray path, an empty id, an overlong id) is not a product page and is
 * ignored here; the worker falls through to the store page or a 404.
 */
export function productIdFromPath(pathname: string): string | null {
  if (!pathname.startsWith(PATH_PREFIX)) return null;
  const parts = pathname.slice(PATH_PREFIX.length).split('/').filter(Boolean);
  if (parts.length < 3 || parts[1] !== PRODUCT_SEGMENT) return null;
  let id = parts[2];
  try {
    id = decodeURIComponent(id);
  } catch {
    return null;
  }
  id = id.trim();
  if (!id || id.length > PRODUCT_ID_MAX || /[\s/]/.test(id)) return null;
  return id;
}

/**
 * Growth page from the tail of /s/<slug>/…:
 *   /s/<slug>/shop          → 'shop'
 *   /s/<slug>/categories    → 'categories'
 *   /s/<slug>/cart          → 'cart'
 *   /s/<slug>/c/<catSlug>   → 'category' + categorySlug
 * Anything else (an unknown tail, an overlong or malformed category slug) is
 * not a page; the worker treats that as the landing page and 404s unknown
 * clearer shapes exactly as it did before these pages existed.
 */
export interface PageRef {
  page: StorePage;
  categorySlug: string | null;
}

export function pageFromPath(pathname: string): PageRef | null {
  if (!pathname.startsWith(PATH_PREFIX)) return null;
  const parts = pathname.slice(PATH_PREFIX.length).split('/').filter(Boolean);
  if (parts.length < 2) return null;
  const seg = parts[1];
  if ((seg === 'shop' || seg === 'categories' || seg === 'cart' || seg === 'about' || seg === 'contact') && parts.length === 2) {
    return { page: seg, categorySlug: null };
  }
  if (seg === 'c' && parts.length === 3) {
    let slug = parts[2];
    try {
      slug = decodeURIComponent(slug);
    } catch {
      return null;
    }
    slug = slug.trim().toLowerCase();
    if (!slug || slug.length > SLUG_MAX || !SLUG_RE.test(slug)) return null;
    return { page: 'category', categorySlug: slug };
  }
  return null;
}

/** Display name for a category slug: 'hair-care' → 'Hair Care'. */
export function categoryLabel(categorySlug: string): string {
  return categorySlug
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function pageFields(pathname: string): Pick<Resolution, 'page' | 'categorySlug'> {
  const ref = pageFromPath(pathname);
  return ref ? { page: ref.page, categorySlug: ref.categorySlug } : { page: null, categorySlug: null };
}

/**
 * Resolution precedence (documented, deterministic):
 *   1. explicit path  /s/<slug>
 *   2. tenant subdomain  <slug>.<base-domain>
 *   3. preview query  ?store=<slug>   (preview flag separate)
 * Preview is a *mode*, not a source: it can accompany any of the three and is
 * the only way ?tier= is honoured.
 */
export function resolveTenant(input: TenantInput): Resolution {
  const host = normaliseHostname(input.hostname ?? '');
  const search = typeof input.search === 'string' ? input.search : '';
  const pathname = typeof input.pathname === 'string' ? input.pathname || '/' : '/';
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  const preview = params.get(QUERY_PREVIEW) === '1';
  const rawTier = (params.get(QUERY_TIER) || '').toLowerCase();
  const tierOverride: Tier | null =
    preview && (rawTier === 'growth' || rawTier === 'starter') ? (rawTier as Tier) : null;

  const base: Resolution = {
    slug: null,
    source: 'none',
    preview,
    tierOverride,
    host,
    malformed: false,
    reason: 'no-tenant',
    productId: productIdFromPath(pathname),
    ...pageFields(pathname),
  };

  if (!isValidHostname(host)) {
    return { ...base, malformed: true, reason: 'malformed-slug', rejectedSlug: input.hostname };
  }

  const fromPath = pathSlug(pathname);
  if (fromPath.slug) {
    return { ...base, slug: fromPath.slug, source: 'path', reason: null };
  }
  if (fromPath.tried) {
    return {
      ...base,
      malformed: true,
      reason: 'malformed-slug',
      rejectedSlug: fromPath.rejected ?? '',
    };
  }

  const label = tenantLabel(host);
  if (label) {
    const slug = normaliseSlug(label);
    if (slug) return { ...base, slug, source: 'subdomain', reason: null };
    return { ...base, malformed: true, reason: 'malformed-slug', rejectedSlug: label };
  }

  if (params.has(QUERY_STORE)) {
    const raw = params.get(QUERY_STORE) ?? '';
    if (!raw.trim()) return base;
    const slug = normaliseSlug(raw);
    if (slug) return { ...base, slug, source: 'query', reason: null };
    return { ...base, malformed: true, reason: 'malformed-slug', rejectedSlug: raw };
  }

  return base;
}

/** Canonical URL for a resolved tenant: one stable URL per store. */
export function canonicalFor(resolution: Resolution, slug: string): string {
  const host = resolution.host || BASE_DOMAINS[0];
  if (resolution.source === 'subdomain') return `https://${host}/`;
  return `https://${host}${PATH_PREFIX}${slug}`;
}
