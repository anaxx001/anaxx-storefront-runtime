import { featuresForTier, resolveTier, buildTheme, type Features, type StoreTheme } from './theme';
import { formatMoney, discountPercent } from './format';
import { resolvePriceUnit, type PriceUnit } from '../config/price-units';
import { groupByCategory, gallery, isLowStock, isOutOfStock, primaryImage, type Product, type Store, type StoreCategory } from './types';
import type { Resolution, StorePage, Tier } from './resolve';
import { categoryLabel } from './resolve';
import {
  buildEnquiryUrl,
  buildOrderUrl,
  buildStoreContactUrl,
  buildTextUrl,
  normaliseWhatsAppNumber,
} from './whatsapp';
import { CONSULT_BAND, PICKUP_BAND } from '../config/bands';
import { socialLinks, type SocialLink } from './socials';
import { productHref, storeHref, storeNav, type StoreNav } from './paths';

/** Shown instead of a price when the row's price is null. Never a zero. */
export const CONTACT_FOR_PRICE = 'Contact for price';

/**
 * The store's theme object, whether PostgREST handed it back as jsonb or as a
 * JSON string. Anything unreadable is simply "no keys", never a throw.
 */
export function readThemeObject(theme: unknown): Record<string, unknown> {
  if (!theme) return {};
  let value: unknown = theme;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return {};
    }
  }
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** A usable image reference: https/root-relative only, never javascript: etc. */
export function isImageRef(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  return /^https?:\/\//i.test(trimmed);
}

/**
 * Which image fills the hero, in fallback order:
 *
 *   1. theme.hero_image_url   - the client's own pick, saved by the Anaxx
 *                               admin store-settings "Hero image" field into
 *                               the store's existing theme JSON. No migration.
 *   2. store.hero_image_url   - the same override as a plain column, for the
 *                               day the stores table grows one (read
 *                               defensively; absent today, so never required).
 *   3. the first product image with a real URL - today's automatic pick,
 *                               unchanged, so every store still has a hero
 *                               with nobody touching anything.
 *
 * A blank/invalid value at any step is skipped, not rendered.
 */
export function resolveHeroImage(
  store: Store,
  productImage: string | null
): { image: string | null; source: 'theme' | 'column' | 'product' | 'none' } {
  const fromTheme = readThemeObject(store.theme).hero_image_url;
  if (isImageRef(fromTheme)) return { image: fromTheme.trim(), source: 'theme' };

  const fromColumn = (store as unknown as Record<string, unknown>).hero_image_url;
  if (isImageRef(fromColumn)) return { image: fromColumn.trim(), source: 'column' };

  if (isImageRef(productImage)) return { image: productImage, source: 'product' };
  return { image: null, source: 'none' };
}

export interface ProductView {
  id: string;
  name: string;
  description: string | null;
  category: string;
  /** null when the row has no price. Never coerced to 0. */
  price: number | null;
  priced: boolean;
  priceWas: number | null;
  priceLabel: string;
  priceWasLabel: string | null;
  discount: number | null;
  image: string | null;
  images: string[];
  outOfStock: boolean;
  lowStock: boolean;
  orderUrl: string | null;
  enquiryUrl: string | null;
  alt: string;
  /** This product's own page: /s/<slug>/p/<id>, preview flag preserved. */
  href: string;
  /** One honest word on stock, read from the row's stock_status. */
  stockLabel: string;
}

export interface CategoryView {
  category: string;
  slug: string;
  count: number;
}

export interface ViewModel {
  slug: string;
  name: string;
  tagline: string | null;
  logoUrl: string | null;
  status: string;
  /** The store's own home path, preview flag preserved. */
  href: string;
  currency: string;
  preview: boolean;
  tier: Tier;
  tierSource: string;
  /** What the stored price numbers mean: 'major' naira, 'minor' kobo. */
  priceUnit: PriceUnit;
  priceUnitSource: string;
  features: Features;
  theme: StoreTheme;
  whatsapp: { number: string | null; contactUrl: string | null };
  products: ProductView[];
  categories: CategoryView[];
  hero: {
    eyebrow: string;
    lines: string[];
    image: string | null;
    imageAlt: string;
    lede: string;
  };
  seo: { title: string; description: string; canonical: string; ogImage: string | null };
  counts: { products: number; categories: number; outOfStock: number; unpriced: number };
  /**
   * Customer-facing pickup copy. The owner's own words when the store row has
   * them (migration_010 pickup_line / pickup_note), otherwise today's defaults
   * from config/bands.ts. `source` says which, so the page can decide whether
   * placeholder copy is allowed to show on a live store.
   */
  bands: {
    consult: typeof CONSULT_BAND;
    pickup: {
      eyebrow: string;
      title: string;
      lede: string;
      note: string;
    };
    pickupSource: 'store' | 'default';
    consultUrl: string | null;
  };
  /** Icon-only footer links the store actually has (may be empty). */
  socials: SocialLink[];
  /**
   * Growth pages: which of them this request is rendering, from the path.
   * null means the landing page (the only page a starter store ever serves).
   */
  page: StorePage | null;
  /** Category page: the requested slug and its display title. */
  categorySlug: string | null;
  categoryTitle: string | null;
  /** Where this tier's nav points: real growth pages, or starter anchors. */
  nav: StoreNav;
  /** Landing highlights: the first few in-stock pieces, capped for the page. */
  featured: ProductView[];
}

export function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'collection';
}

/** Split a tagline into two balanced display lines. */
export function splitTagline(tagline: string): string[] {
  const clean = tagline.trim().replace(/\s+/g, ' ');
  if (!clean) return [];
  const words = clean.split(' ');
  if (words.length < 4) return [clean];
  let best = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const diff = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

function ordinalText(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

/** Case-insensitive, trimmed key used to match a row's name to a product's text. */
export function categoryKey(name: string | null | undefined): string {
  return (name || '').trim().toLowerCase();
}

/**
 * Give every product the canonical spelling from the store's category list.
 *
 * A store may rename "wigs" to "Wigs" and leave the product rows alone; the
 * storefront should still show one heading with that row's exact wording, and
 * the chip's data attribute has to agree with the card's label or filtering
 * silently breaks. Products whose text matches no row keep their own text, so
 * nothing becomes unreachable in the catalogue and no product is modified.
 */
export function applyCategoryRows(products: Product[], rows: StoreCategory[]): Product[] {
  if (!rows.length) return products;
  const canonical = new Map<string, string>();
  for (const row of rows) {
    const key = categoryKey(row.name);
    if (key && !canonical.has(key)) canonical.set(key, row.name.trim());
  }
  if (!canonical.size) return products;
  return products.map((p) => {
    const name = canonical.get(categoryKey(p.category));
    return name && name !== p.category ? { ...p, category: name } : p;
  });
}

/**
 * The chip list / category headings for a store.
 *
 * With rows: the owner's order, each row counted by matching products
 * (case-insensitive). A row with no products is left out of the shopper-facing
 * list because an empty chip filters the catalogue down to nothing.
 *
 * Without rows: the pre-migration behaviour, categories in product arrival
 * order. That is the fallback that keeps old stores and un-migrated
 * deployments rendering exactly as they did.
 */
export function buildCategoryList(products: Product[], rows: StoreCategory[]): CategoryView[] {
  if (!rows.length) {
    return groupByCategory(products).map((g) => ({
      category: g.category,
      slug: slugifyCategory(g.category),
      count: g.products.length,
    }));
  }
  const counts = new Map<string, number>();
  for (const p of products) {
    const key = categoryKey(p.category);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const seen = new Set<string>();
  const out: CategoryView[] = [];
  for (const row of rows) {
    const key = categoryKey(row.name);
    const name = row.name.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const count = counts.get(key) ?? 0;
    if (!count) continue;
    out.push({ category: name, slug: slugifyCategory(name), count });
  }
  return out;
}

export function buildViewModel(
  store: Store,
  products: Product[],
  opts: { resolution: Resolution; tierOverride?: Tier | null; categories?: StoreCategory[] }
): ViewModel {
  const theme = buildTheme(store.theme);
  const { tier, source } = resolveTier({
    slug: store.slug,
    dbTier: store.tier,
    override: opts.tierOverride ?? opts.resolution.tierOverride,
  });
  const features = featuresForTier(tier);
  const currency = store.currency || 'NGN';
  // What the stored price numbers mean for THIS store: naira or kobo.
  const { unit: priceUnit, source: priceUnitSource } = resolvePriceUnit({
    slug: store.slug,
    dbUnit: store.price_unit,
    prices: products.flatMap((p) => [p.price, p.price_was] as Array<number | null | undefined>),
  });
  // The store's own category list wins; with no rows the products decide, which
  // is exactly the pre-011 behaviour.
  const categoryRows = opts.categories ?? [];
  const listed = applyCategoryRows(products, categoryRows);

  const views: ProductView[] = listed.map((p) => {
    // A null price is NOT zero. It renders as "Contact for price" plus an
    // enquiry link, so no customer is ever quoted a number the row does not hold.
    const raw = p.price == null || p.price === undefined ? null : Number(p.price);
    const priced = raw != null && Number.isFinite(raw) && raw > 0;
    const price = priced ? (raw as number) : null;
    const priceLabel =
      price == null ? CONTACT_FOR_PRICE : formatMoney(price, p.currency || currency, priceUnit);
    const priceWas = p.price_was == null ? null : Number(p.price_was);
    const enquiryUrl = price == null ? enquiryLink(p, store) : null;
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      category: (p.category || '').trim() || 'Collection',
      price,
      priced: price != null,
      priceWas,
      priceLabel,
      priceWasLabel:
        price != null && priceWas && priceWas > price
          ? formatMoney(priceWas, p.currency || currency, priceUnit)
          : null,
      discount: price != null ? discountPercent(price, priceWas) : null,
      image: primaryImage(p),
      images: gallery(p),
      outOfStock: isOutOfStock(p),
      lowStock: isLowStock(p),
      orderUrl: price == null ? enquiryUrl : outOfStockSafeOrder(p, store, priceLabel),
      enquiryUrl,
      alt: p.name,
      href: productHref(store.slug, p.id, opts.resolution.preview),
      stockLabel: isOutOfStock(p) ? 'Out of stock' : isLowStock(p) ? 'Low stock' : 'In stock',
    };
  });

  const categories: CategoryView[] = buildCategoryList(listed, categoryRows);

  // Fallback order documented on resolveHeroImage: theme.hero_image_url ->
  // stores.hero_image_url -> first product image -> plain hero.
  const heroPick = resolveHeroImage(store, views.find((v) => v.image)?.image ?? null);
  const heroImage = heroPick.image;
  const lines = splitTagline(store.tagline || store.name);
  const productsText = ordinalText(views.length, 'piece', 'pieces');
  const categoriesText = ordinalText(categories.length, 'category', 'categories');
  const lede = `${productsText} across ${categoriesText}. Order directly on WhatsApp.`;

  const canonical =
    opts.resolution.source === 'subdomain'
      ? `https://${opts.resolution.host}/`
      : `https://${opts.resolution.host}/s/${store.slug}`;

  const title = store.tagline ? `${store.name} · ${store.tagline}` : store.name;
  const description = [store.tagline, lede].filter(Boolean).join(' ').slice(0, 300);

  // Growth-only pages. A starter store has page=null and its nav hrefs stay the
  // hash anchors, so its document is byte-identical to what it shipped before.
  const growth = tier === 'growth';
  const page: StorePage | null = growth ? opts.resolution.page ?? null : null;
  const categorySlug = page === 'category' ? opts.resolution.categorySlug ?? null : null;
  // A landing page highlights its first few pieces; a category page needs the
  // pieces in that category and nothing else.
  const featured = views.filter((v) => !v.outOfStock).slice(0, 6);

  return {
    slug: store.slug,
    name: store.name,
    tagline: store.tagline,
    logoUrl: store.logo_url,
    status: store.status || 'live',
    href: storeHref(store.slug, opts.resolution.preview),
    currency,
    preview: opts.resolution.preview,
    tier,
    tierSource: source,
    priceUnit,
    priceUnitSource,
    features,
    theme,
    whatsapp: {
      number: normaliseWhatsAppNumber(store.whatsapp_number),
      contactUrl: buildStoreContactUrl(store.whatsapp_number, store.name),
    },
    products: views,
    categories,
    hero: {
      eyebrow: store.name,
      lines,
      image: heroImage,
      imageAlt: views.find((v) => v.image)?.alt ?? store.name,
      lede,
    },
    seo: { title, description, canonical, ogImage: heroImage },
    counts: {
      products: views.length,
      categories: categories.length,
      outOfStock: views.filter((v) => v.outOfStock).length,
      unpriced: views.filter((v) => !v.priced).length,
    },
    socials: socialLinks(store as unknown as Record<string, unknown>),
    page,
    categorySlug,
    categoryTitle: categorySlug ? categoryLabel(categorySlug) : null,
    nav: storeNav(store.slug, growth, opts.resolution.preview),
    featured,
    bands: {
      consult: CONSULT_BAND,
      ...pickupCopy(store),
      consultUrl: buildTextUrl(
        store.whatsapp_number,
        CONSULT_BAND.message.replace('{store}', store.name.trim())
      ),
    },
  };
}

/**
 * Pickup band copy. A store's own pickup_line / pickup_note win; anything blank
 * falls back to PICKUP_BAND, one field at a time, so half-filled copy never
 * renders as an empty heading. When the owner typed a note it replaces the
 * lede-and-note pair with that single sentence rather than printing it thrice.
 */
function pickupCopy(store: Store): {
  pickup: { eyebrow: string; title: string; lede: string; note: string };
  pickupSource: 'store' | 'default';
} {
  const line = typeof store.pickup_line === 'string' ? store.pickup_line.trim() : '';
  const note = typeof store.pickup_note === 'string' ? store.pickup_note.trim() : '';
  if (!line && !note) {
    return { pickup: { ...PICKUP_BAND }, pickupSource: 'default' };
  }
  return {
    pickup: {
      eyebrow: PICKUP_BAND.eyebrow,
      title: line || PICKUP_BAND.title,
      lede: note || PICKUP_BAND.lede,
      note: note ? '' : PICKUP_BAND.note,
    },
    pickupSource: 'store',
  };
}

function enquiryLink(p: Product, store: Store): string | null {
  try {
    return buildEnquiryUrl({ number: store.whatsapp_number, storeName: store.name, productName: p.name });
  } catch {
    return null;
  }
}

function outOfStockSafeOrder(p: Product, store: Store, priceLabel: string): string | null {
  if (isOutOfStock(p)) return null;
  try {
    return buildOrderUrl({
      number: store.whatsapp_number,
      storeName: store.name,
      productName: p.name,
      priceLabel,
    });
  } catch {
    return null;
  }
}

/**
 * Product-page lookup. Strictly a filter on the store's own catalogue: an id
 * that belongs to another store simply is not here, which is what makes a
 * cross-store product URL a 404 instead of a peek at someone else's stock.
 */
export function locateProduct(
  vm: Pick<ViewModel, 'products'>,
  id: string | null | undefined
): ProductView | null {
  if (!id) return null;
  return vm.products.find((p) => p.id === id) ?? null;
}
