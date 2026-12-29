/**
 * Runtime configuration.
 *
 * ── ABOUT THE SUPABASE KEYS ───────────────────────────────────────────────
 * SUPABASE_ANON_KEY below is the project's *publishable / anon* key. It is
 * designed to be shipped to browsers: it grants nothing on its own, and every
 * read is filtered by Row Level Security (anon can only see published stores,
 * only the public column list, and only visible products of live stores).
 *
 * The service-role credential (SUPABASE_SERVICE_KEY) is DIFFERENT: it is a
 * Cloudflare Pages *secret*, injected into the Worker at runtime via env. It
 * must never be written into this file, the build output, or any response.
 * It is read only by server-side preview/draft-access branches in the Worker
 * and template routes. Public live-store reads use the publishable key; the
 * stores RLS policy still hides draft rows from anonymous requests.
 * ─────────────────────────────────────────────────────────────────────────
 */

export const SUPABASE_URL = 'https://rartqeehwlaonuwibrzf.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_F5knW-qKqBUis1Rr1sh-Fw_ZMGiF0YS';

/**
 * Name of the Cloudflare Pages secret holding the service credential.
 * Only the NAME lives in code; the value is env at runtime.
 */
export const SUPABASE_SERVICE_KEY_ENV = 'SUPABASE_SERVICE_KEY';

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

/**
 * Columns that only exist once database/migration_010 (PROPOSED, awaiting the
 * owner's approval) has been applied. They are requested as an optional tier of
 * the store query: PostgREST answers 400 for a column it cannot see, so the
 * fetch ladder in lib/api.ts drops this tier and re-reads the guaranteed
 * columns. That keeps live stores rendering before the migration lands and
 * gives them socials + editable copy the moment it does, with no deploy.
 */
export const STORE_COLUMNS_OPTIONAL = [
  'instagram_url',
  'tiktok_url',
  'facebook_url',
  'x_url',
  'pickup_line',
  'pickup_note',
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
  'created_at',
  'is_featured',
  'is_new',
  'sort_order',
  'variants',
] as const;

/** Product cap for a single storefront render. Phase 1 has no pagination. */
export const PRODUCT_LIMIT = 200;

/**
 * Columns of public.store_categories (migration 011) the storefront needs.
 * Only these three are ever requested; nothing owner-private lives here.
 */
export const CATEGORY_COLUMNS = ['id', 'name', 'display_order', 'image_url'] as const;

/**
 * A store's category list is small (a handful per store). The cap only stops a
 * runaway row count from being fetched on a page render.
 */
export const CATEGORY_LIMIT = 100;
