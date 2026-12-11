/**
 * Runtime configuration.
 *
 * ── ABOUT THE SUPABASE KEY ────────────────────────────────────────────────
 * The value below is the project's *publishable / anon* key. It is designed to
 * be shipped to browsers: it grants nothing on its own, and every read is
 * filtered by Row Level Security (anon can only see published stores, only the
 * public column list, and only visible products of live stores).
 *
 * It is NOT a secret and it is NOT a service key. No service_role key, no
 * management token, and no database password exists anywhere in this repo, in
 * the build output, or in the deployed preview. If that ever changes, the
 * runtime is broken.
 * ─────────────────────────────────────────────────────────────────────────
 */

export const SUPABASE_URL = 'https://rartqeehwlaonuwibrzf.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_F5knW-qKqBUis1Rr1sh-Fw_ZMGiF0YS';

/** Host the preview is deployed on. Tenant subdomains hang off this. */
export const BASE_DOMAINS: readonly string[] = ['anaxx-storefront-preview.pages.dev'];

/** Path-based tenancy: /s/<slug>. */
export const PATH_PREFIX = '/s/';

/** Query-based tenancy (preview only in practice): ?store=<slug>&preview=1. */
export const QUERY_STORE = 'store';
export const QUERY_PREVIEW = 'preview';
export const QUERY_TIER = 'tier';

/**
 * Columns the anon role is *granted*. Owner/ops columns (owner_email, notes,
 * customer_name, cloudflare_project, live_url, repo_url) are deliberately
 * absent — asking for them returns 42501 and the runtime never asks.
 */
export const STORE_COLUMNS = [
  'id',
  'name',
  'slug',
  'tagline',
  'logo_url',
  'theme',
  'currency',
  'whatsapp_number',
  'status',
] as const;

export const PRODUCT_COLUMNS = [
  'store_id',
  'id',
  'name',
  'description',
  'price',
  'price_was',
  'currency',
  'category',
  'image_url',
  'images',
  'stock_status',
  'is_visible',
  'sort_order',
] as const;

/** Product cap for a single storefront render. Phase 1 has no pagination. */
export const PRODUCT_LIMIT = 200;
