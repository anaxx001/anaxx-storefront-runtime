import {
  CATEGORY_COLUMNS,
  CATEGORY_LIMIT,
  PRODUCT_COLUMNS,
  PRODUCT_LIMIT,
  STORE_COLUMNS,
  STORE_COLUMNS_OPTIONAL,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from '../config/runtime';
import type { Product, Store, StoreCategory } from './types';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'HttpError';
  }
}

export interface FetchResult<T> {
  data: T;
  status: number;
  /** bytes of the JSON body actually transferred (used by the perf report) */
  bytes: number;
}

export interface AuthOptions {
  signal?: AbortSignal;
  /**
   * Credential override. Only ever set by the preview branch of the Worker
   * (server-side service secret). When absent the publishable key is used.
   */
  key?: string;
}

function headers(key?: string): Record<string, string> {
  const credential = key || SUPABASE_ANON_KEY;
  return {
    apikey: credential,
    Authorization: `Bearer ${credential}`,
    Accept: 'application/json',
  };
}

export async function restGet<T>(path: string, init?: AuthOptions): Promise<FetchResult<T>> {
  const url = `${SUPABASE_URL}/rest/v1/${path}`;
  const res = await fetch(url, { headers: headers(init?.key), signal: init?.signal });
  const text = await res.text();
  if (!res.ok) {
    // The body can echo request headers on some gateway errors, so it is
    // trimmed and never includes the credential we sent.
    throw new HttpError(res.status, text.slice(0, 300) || res.statusText);
  }
  let data: unknown = [];
  try {
    data = text ? JSON.parse(text) : [];
  } catch {
    throw new HttpError(res.status, 'invalid json from api');
  }
  return { data: data as T, status: res.status, bytes: text.length };
}

/**
 * Look up one store by slug.
 *
 * Column list is explicit and public-only. `tier` is included as a public
 * plan marker; the stores RLS policy still limits publishable-key reads to
 * live stores. Owner and operations columns are never requested.
 *
 * With the preview credential the same query returns unpublished rows and the
 * tier column, which is what makes a draft store previewable at all.
 */
export async function fetchStoreBySlug(slug: string, init?: AuthOptions): Promise<Store | null> {
  const guaranteed = [...STORE_COLUMNS].join(',');
  const optional = STORE_COLUMNS_OPTIONAL.join(',');
  const filter = `&slug=eq.${encodeURIComponent(slug)}&limit=1`;

  /*
   * Ladder, widest first. Two things can be missing and both are optional:
   *   - migration_010 columns (not applied yet → 42703)
   * PostgREST reports both as 400, so a failed attempt drops one tier and
   * retries rather than taking the store page down. A live store therefore
   * still renders today, and picks up socials/pickup copy the moment the
   * migration lands.
   */
  const attempts = [
    `${guaranteed},${optional},tier`,
    `${guaranteed},${optional}`,
    `${guaranteed},tier`,
    guaranteed,
  ];
  let lastErr: unknown = null;
  for (const cols of attempts) {
    try {
      const { data } = await restGet<Store[]>(`stores?select=${cols}${filter}`, init);
      return (data[0] as Store) ?? null;
    } catch (err) {
      lastErr = err;
      if (!(err instanceof HttpError && (err.status === 400 || err.status === 401 || err.status === 403))) {
        throw err;
      }
    }
  }
  // Every shape failed: surface the narrowest attempt's error so the caller's
  // 500/404 path is honest rather than inventing a store.
  throw lastErr;
}

export interface ProductQueryOptions {
  /** ignored for anon reads (RLS forces it) but kept for parity with owner reads */
  includeHidden?: boolean;
  limit?: number;
  signal?: AbortSignal;
  /** Preview-only credential override, see AuthOptions.key. */
  key?: string;
}

/** Visible products of exactly one store, in browse order. */
export async function fetchStoreProducts(
  storeId: string,
  opts: ProductQueryOptions = {}
): Promise<Product[]> {
  const cols = [...PRODUCT_COLUMNS, 'store_id'].join(',');
  const q =
    `store_products?select=${cols}` +
    `&store_id=eq.${encodeURIComponent(storeId)}` +
    (opts.includeHidden ? '' : '&is_visible=eq.true') +
    // Admin drag order wins; products the admin has not ordered (null
    // sort_order) come newest-first, so a fresh upload lands at the top of the
    // shelf instead of wherever its name happens to fall.
    `&order=sort_order.asc.nullsfirst,created_at.desc,name.asc&limit=${opts.limit ?? PRODUCT_LIMIT}`;
  const { data } = await restGet<Array<Product & { store_id: string }>>(q, {
    signal: opts.signal,
    key: opts.key,
  });
  // Defence in depth: RLS already scopes this, and we drop anything that is
  // not provably this store's row or not visible.
  return data
    .filter((p) => p && p.store_id === storeId)
    .filter((p) => opts.includeHidden || p.is_visible !== false)
    .map(({ store_id: _storeId, ...p }) => p as Product);
}

/** Raw probe used by the tenant-isolation tests. */
export function probePath(path: string, init?: AuthOptions): Promise<FetchResult<unknown>> {
  return restGet(path, init);
}

/**
 * A store's own category list (migration 011), already in the owner's order.
 *
 * This table is optional infrastructure: a deployment that has not run
 * migration_011 answers 400/404 for it, and the storefront must keep working
 * exactly as before. So any failure here returns [] rather than throwing, and
 * buildViewModel reads that as "no rows yet" and derives the list from the
 * products, which is the pre-011 behaviour.
 */
export async function fetchStoreCategories(
  storeId: string,
  opts: ProductQueryOptions = {}
): Promise<StoreCategory[]> {
  const cols = CATEGORY_COLUMNS.join(',');
  const q =
    `store_categories?select=${cols}` +
    `&store_id=eq.${encodeURIComponent(storeId)}` +
    `&order=display_order.asc.nullsfirst,name.asc&limit=${CATEGORY_LIMIT}`;
  try {
    const { data } = await restGet<Array<StoreCategory & { store_id?: string }>>(q, {
      signal: opts.signal,
      key: opts.key,
    });
    return data.filter((c) => c && typeof c.name === 'string' && c.name.trim() !== '');
  } catch (err) {
    if (err instanceof HttpError) return [];
    return [];
  }
}


/** Published, permission-confirmed reviews for one store. Missing review
 * infrastructure fails closed to an empty section, never to sample content. */
export async function fetchStoreReviews(
  storeId: string,
  opts: ProductQueryOptions = {}
): Promise<import('./types').StoreReview[]> {
  const q =
    `store_reviews?select=id,customer_name,quote,rating,photo_url,review_date` +
    `&store_id=eq.${encodeURIComponent(storeId)}` +
    `&status=eq.published&permission_confirmed=eq.true` +
    `&order=sort_order.asc,created_at.desc&limit=12`;
  try {
    const { data } = await restGet<import('./types').StoreReview[]>(q, {
      signal: opts.signal,
      key: opts.key,
    });
    return data.filter((r) =>
      r && typeof r.id === 'string' &&
      typeof r.customer_name === 'string' && r.customer_name.trim() &&
      typeof r.quote === 'string' && r.quote.trim() &&
      (r.rating == null || (Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5))
    ).map((r) => ({
      id: r.id,
      customer_name: r.customer_name.trim().slice(0, 120),
      quote: r.quote.trim().slice(0, 1500),
      rating: r.rating == null ? null : r.rating,
      photo_url: typeof r.photo_url === 'string' && /^https?:\/\//i.test(r.photo_url) ? r.photo_url : null,
      review_date: typeof r.review_date === 'string' ? r.review_date : null,
    }));
  } catch {
    return [];
  }
}
