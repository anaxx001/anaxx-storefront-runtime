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
 * Column list is explicit and public-only. `tier` is requested separately
 * because the anon role is not currently granted it (42501); when the grant
 * lands the runtime picks the column up with no code change, otherwise it
 * falls back to the public tier map.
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
   *   - `tier`      (anon role not granted it → 42501)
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

/**
 * Just the tier, read server-side. Public (publishable) reads cannot see
 * stores.tier, which is why a Growth client's runtime page was falling back to
 * the slug map and losing search, chips and sort. When the deployment holds a
 * service credential we read this one column with it and nothing else, so no
 * draft row, no private field and no wider grant is involved.
 */
export async function fetchStoreTier(slug: string, init?: AuthOptions): Promise<string | null> {
  try {
    const { data } = await restGet<Array<{ tier: string | null }>>(
      `stores?select=tier&slug=eq.${encodeURIComponent(slug)}&limit=1`,
      init
    );
    return (data[0] && data[0].tier) || null;
  } catch {
    return null;
  }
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
    `&order=sort_order.asc.nullsfirst,name.asc&limit=${opts.limit ?? PRODUCT_LIMIT}`;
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
