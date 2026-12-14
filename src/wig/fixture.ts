/**
 * Local preview fixture store (development only).
 *
 * Purpose: prove the ported template renders a store whose branding, colours
 * and catalogue are deliberately nothing like the sample ("The Hair Edit" /
 * "Soft waves. Bold presence." / 9 wigs), and whose pieces carry no uploaded
 * photography at all, so every fallback path is exercised at once.
 *
 * It is inert unless the worker is given WIG_FIXTURE=true (scripts/_preview.mjs
 * sets it), never matches a real slug, and reads no database.
 */
import type { Product, Store, StoreCategory } from '../lib/types';

export const FIXTURE_SLUG = 'wig-fixture';

export function isFixtureSlug(slug: string | null | undefined): boolean {
  return (slug ?? '').toLowerCase() === FIXTURE_SLUG;
}

export const FIXTURE_STORE = {
  id: '00000000-0000-4000-8000-0000000000f1',
  name: 'Amara Strands',
  slug: FIXTURE_SLUG,
  tagline: 'Frontals, closures and bundles, measured to your head.',
  logo_url: null,
  instagram_url: 'https://instagram.com/amarastrands',
  tiktok_url: 'https://tiktok.com/@amarastrands',
  facebook_url: null,
  x_url: null,
  pickup_line: 'Pickup: 12 Aba Road, Port Harcourt, weekdays 10am to 5pm.',
  pickup_note: 'Lagos and Port Harcourt delivery is 1 to 2 days after payment clears.',
  // Plum and rose, nothing like the sample's ink and blush.
  theme: {
    template: 'wig',
    ink: '#2a1420',
    accent: '#8e4f6a',
    cream: '#fdf6f4',
    sand: '#e7d3d8',
    blush: '#b9738c',
  },
  currency: 'NGN',
  whatsapp_number: '2348030000001',
  status: 'live',
  tier: 'growth',
} as unknown as Store;

const piece = (
  id: string,
  name: string,
  category: string,
  price: number,
  priceWas: number | null,
  description: string,
  stock: 'in_stock' | 'low_stock' | 'out_of_stock',
  sort: number
): Product => ({
  id,
  name,
  description,
  price,
  price_was: priceWas,
  currency: 'NGN',
  category,
  image_url: null,
  images: null,
  stock_status: stock,
  is_visible: true,
  sort_order: sort,
});

export const FIXTURE_PRODUCTS: Product[] = [
  piece('fx-1', 'Kemi Curly Frontal 13x4', 'Frontal Units', 185000, 210000, 'Curly frontal, 13x4 lace, 180 density.', 'in_stock', 1),
  piece('fx-2', 'Zara Bone Straight Frontal', 'Frontal Units', 172000, null, 'Bone straight frontal, pre-plucked hairline.', 'in_stock', 2),
  piece('fx-3', 'Ifeoma Body Wave Closure', 'Closures', 96000, null, '5x5 body wave closure, 150 density.', 'low_stock', 3),
  piece('fx-4', 'Nkem Deep Wave Bundle Set', 'Bundles', 148000, 165000, 'Three bundles, 20/22/24 inches, deep wave.', 'in_stock', 4),
  piece('fx-5', 'Ada Straight Bundle', 'Bundles', 52000, null, 'Single 18 inch straight bundle, 100 grams.', 'out_of_stock', 5),
  piece('fx-6', 'Chidinma Kinky Curly Closure', 'Closures', 88000, null, '4x4 kinky curly closure, 160 density.', 'in_stock', 6),
];

export const FIXTURE_CATEGORIES: StoreCategory[] = [
  { id: 'fx-cat-1', name: 'Frontal Units', display_order: 1 },
  { id: 'fx-cat-2', name: 'Closures', display_order: 2 },
  { id: 'fx-cat-3', name: 'Bundles', display_order: 3 },
];
