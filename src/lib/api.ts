import {
  PRODUCT_COLUMNS,
  PRODUCT_LIMIT,
  STORE_COLUMNS,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from '../config/runtime';
import type { Product, Store } from './types';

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

function headers(): Record<string, string> {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    Accept: 'application/json',
  };
}

export async function restGet<T>(path: string, init?: { signal?: AbortSignal }): Promise<FetchResult<T>> {
  const url = `${SUPABASE_URL}/rest/v1/${path}`;
  const res = await fetch(url, { headers: headers(), signal: init?.signal });
  const text = await res.text();
  if (!res.ok) {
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
 */
export async function fetchStoreBySlug(
  slug: string,
  init?: { signal?: AbortSignal }
): Promise<Store | null> {
  const base = `stores?select=${[...STORE_COLUMNS].join(',')}`;
  const filter = `&slug=eq.${encodeURIComponent(slug)}&limit=1`;

  try {
    const { data } = await restGet<Store[]>(`${base},tier${filter}`, init);
    return (data[0] as Store) ?? null;
  } catch (err) {
    if (err instanceof HttpError && (err.status === 401 || err.status === 403 || err.status === 400)) {
      const { data } = await restGet<Store[]>(`${base}${filter}`, init);
      return (data[0] as Store) ?? null;
    }
    throw err;
  }
}

export interface ProductQueryOptions {
  /** ignored for anon reads (RLS forces it) but kept for parity with owner reads */
  includeHidden?: boolean;
  limit?: number;
  signal?: AbortSignal;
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
  const { data } = await restGet<Array<Product & { store_id: string }>>(q, { signal: opts.signal });
  // Defence in depth: RLS already scopes this, and we drop anything that is
  // not provably this store's row or not visible.
  return data
    .filter((p) => p && p.store_id === storeId)
    .filter((p) => opts.includeHidden || p.is_visible !== false)
    .map(({ store_id: _storeId, ...p }) => p as Product);
}

/** Raw probe used by the tenant-isolation tests. */
export function probePath(path: string): Promise<FetchResult<unknown>> {
  return restGet(path);
}
