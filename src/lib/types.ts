import type { Tier } from './resolve';

export interface Store {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  logo_url: string | null;
  /**
   * Social links. All four columns arrive with database/migration_010, so they
   * are absent (undefined) on a store read before that migration is applied.
   */
  instagram_url?: string | null;
  tiktok_url?: string | null;
  facebook_url?: string | null;
  x_url?: string | null;
  /**
   * Owner-typed customer-facing copy. Also from migration_010. When present the
   * runtime renders it; when empty it falls back to config/bands.ts defaults.
   */
  pickup_line?: string | null;
  pickup_note?: string | null;
  theme: unknown;
  currency: string | null;
  whatsapp_number: string | null;
  status: string | null;
  /**
   * Explicit demo designation. The only thing that may put a demo badge on a
   * public page; never inferred from the name, slug or product count. Absent
   * until the column exists, in which case the theme key plays the same role.
   */
  is_demo?: boolean | null;
  /** Present only when the anon grant allows it (Phase 2 proposal). */
  tier?: string | null;
  /**
   * 'major' (whole naira) or 'minor' (kobo). Read server-side alongside tier;
   * absent for the anon grant, in which case price-units.ts decides.
   */
  price_unit?: string | null;
}

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | string;

export interface ProductVariantOption {
  label: string;
  /** Positive or zero price adjustment in the store's configured price unit. */
  priceDelta: number;
  /** False disables this option without removing the product. */
  available?: boolean;
}

export interface ProductVariantGroup {
  id: string;
  name: string;
  required?: boolean;
  options: ProductVariantOption[];
}

export interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  price_was: number | null;
  currency: string | null;
  category: string | null;
  image_url: string | null;
  /** Two shapes exist in production: ["url", …] and [{src, alt}, …]. */
  images: Array<string | { src?: string; alt?: string }> | null;
  stock_status: StockStatus;
  is_visible?: boolean;
  is_featured?: boolean;
  is_new?: boolean;
  /** Upload time (timestamptz, UTC). Drives NEW badges and recent additions. */
  created_at?: string | null;
  sort_order: number | null;
  /** Selectable product options shared by Starter and Growth. */
  variants?: ProductVariantGroup[] | null;
}

export interface StoreData {
  store: Store;
  products: Product[];
  tier: Tier;
  tierSource: 'override' | 'database' | 'map' | 'default';
}

export interface CategoryGroup {
  category: string;
  products: Product[];
}

/**
 * One row of a store's own category list (public.store_categories, migration
 * 011). `display_order` is the owner's order; name matching against
 * store_products.category is case-insensitive and trimmed.
 */
export interface StoreCategory {
  id: string;
  name: string;
  display_order: number | null;
  image_url?: string | null;
}

export function categoryOf(p: Product): string {
  const c = (p.category || '').trim();
  return c || 'Collection';
}

/** Bucket in the order the products arrive (already sort_order, then name). */
export function groupByCategory(products: Product[]): CategoryGroup[] {
  const map = new Map<string, Product[]>();
  for (const p of products) {
    const key = categoryOf(p);
    const bucket = map.get(key);
    if (bucket) bucket.push(p);
    else map.set(key, [p]);
  }
  return [...map.entries()].map(([category, list]) => ({ category, products: list }));
}

export function isOutOfStock(p: Product): boolean {
  return (p.stock_status || '').toLowerCase() === 'out_of_stock';
}

export function isLowStock(p: Product): boolean {
  return (p.stock_status || '').toLowerCase() === 'low_stock';
}

/** Primary image: images[] first, then image_url. Handles both stored shapes. */
export function primaryImage(p: Product): string | null {
  const out = gallery(p);
  return out[0] ?? null;
}

export function gallery(p: Product): string[] {
  const out: string[] = [];
  const add = (u: unknown) => {
    if (typeof u === 'string' && u.trim() && !out.includes(u.trim())) out.push(u.trim());
    else if (u && typeof u === 'object') {
      const src = (u as { src?: unknown }).src;
      if (typeof src === 'string' && src.trim() && !out.includes(src.trim())) out.push(src.trim());
    }
  };
  if (Array.isArray(p.images)) p.images.forEach(add);
  add(p.image_url);
  return out.slice(0, 5);
}


/** A real customer review entered by the store owner after permission is confirmed. */
export interface StoreReview {
  id: string;
  customer_name: string;
  quote: string;
  rating: number | null;
  photo_url: string | null;
  review_date: string | null;
}
