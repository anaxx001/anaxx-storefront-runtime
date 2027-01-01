import { featuresForTier, resolveTier, buildTheme, type Features, type StoreTheme } from './theme';
import { formatMoney, discountPercent } from './format';
import { resolvePriceUnit, type PriceUnit } from '../config/price-units';
import { groupByCategory, gallery, isLowStock, isOutOfStock, primaryImage, type Product, type Store, type StoreCategory, type StoreReview } from './types';
import type { ProductVariantGroup, ProductVariantOption } from './types';
import type { Resolution, StorePage, Tier } from './resolve';
import { categoryLabel } from './resolve';
import {
  buildEnquiryUrl,
  buildOrderUrl,
  buildStoreContactUrl,
  buildTextUrl,
  normaliseWhatsAppNumber,
} from './whatsapp';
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
  /**
   * Selectable options for this product, normalised from the row's variants
   * jsonb. Empty for every product that has none, which is what keeps the
   * pre-variation markup byte-identical.
   */
  variants: ProductVariantGroup[];
}

/**
 * Canonical variant structure, shared by admin, vendor and both storefronts:
 *
 *   [{ id: 'length', name: 'Length', required: true,
 *      options: [{ label: '24 inch', priceDelta: 50000, available: true }] }]
 *
 * priceDelta is in the same minor units as store_products.price. Anything that
 * does not satisfy this shape is dropped here rather than reaching the markup,
 * so a half-written row can never render a broken picker.
 */
export function normaliseVariants(raw: unknown): ProductVariantGroup[] {
  if (!Array.isArray(raw)) return [];
  const groups: ProductVariantGroup[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const g = row as Record<string, unknown>;
    const name = typeof g.name === 'string' ? g.name.trim() : '';
    if (!name) continue;
    const options = Array.isArray(g.options) ? g.options : [];
    const clean: ProductVariantOption[] = [];
    for (const opt of options) {
      if (!opt || typeof opt !== 'object') continue;
      const o = opt as Record<string, unknown>;
      const label = typeof o.label === 'string' ? o.label.trim() : '';
      if (!label) continue;
      if (clean.some((c) => c.label === label)) continue;
      const delta = Number(o.priceDelta);
      clean.push({
        label,
        priceDelta: Number.isFinite(delta) ? Math.trunc(delta) : 0,
        available: o.available !== false,
      });
    }
    if (!clean.length) continue;
    const id =
      typeof g.id === 'string' && g.id.trim()
        ? g.id.trim()
        : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || `group-${groups.length + 1}`;
    if (groups.some((x) => x.id === id)) continue;
    groups.push({ id, name, required: g.required !== false, options: clean });
  }
  return groups;
}

export interface CategoryView {
  category: string;
  slug: string;
  count: number;
}

export interface ViewModel {
  slug: string;
  /** Full legal/business name, retained for SEO and order context. */
  name: string;
  /** Optional shorter name used only for visible storefront branding. */
  displayName?: string;
  tagline: string | null;
  logoUrl: string | null;
  status: string;
  /** Explicitly designated demo store (never inferred from name or content). */
  demo: boolean;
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
  reviews: StoreReview[];
  categories: CategoryView[];
  hero: {
    eyebrow: string;
    lines: string[];
    image: string | null;
    /** Optional phone-specific image, independent of the main and desktop hero. */
    mobileImage: string | null;
    /** Optional desktop-only art direction; used by every standard theme layout. */
    desktopImage: string | null;
    desktopPosition: string;
    imageAlt: string;
    lede: string;
  };
  seo: { title: string; description: string; canonical: string; ogImage: string | null };
  counts: { products: number; categories: number; outOfStock: number; unpriced: number };
  /**
   * Customer-facing pickup copy. Only ever the store's OWN public hours
   * (stores.pickup_note). Empty means the section is not rendered at all: no
   * static fallback copy, and never the admin-only pickup_line.
   */
  bands: {
    pickup: { hours: string };
    pickupSource: 'store' | 'none';
  };
  /** Icon-only footer links the store actually has (may be empty). */
  socials: SocialLink[];
  /**
   * The store's own about copy (stores.theme.about), plain text. null means the
   * owner supplied none, and the /about route is neither linked nor served.
   */
  about: string | null;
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
  opts: { resolution: Resolution; tierOverride?: Tier | null; categories?: StoreCategory[]; reviews?: StoreReview[] }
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
      variants: normaliseVariants(p.variants),
    };
  });

  const categories: CategoryView[] = buildCategoryList(listed, categoryRows);

  // Fallback order documented on resolveHeroImage: theme.hero_image_url ->
  // stores.hero_image_url -> first product image -> plain hero.
  const heroPick = resolveHeroImage(store, views.find((v) => v.image)?.image ?? null);
  const heroImage = heroPick.image;
  const heroTheme = readThemeObject(store.theme);
  const mobileHeroRaw = heroTheme.hero_mobile_image_url;
  const mobileHeroImage = isImageRef(mobileHeroRaw) ? mobileHeroRaw.trim() : null;
  const desktopHeroRaw = heroTheme.hero_desktop_image_url;
  const desktopHeroImage = isImageRef(desktopHeroRaw) ? desktopHeroRaw.trim() : null;
  const desktopPositionRaw = heroTheme.hero_desktop_image_position;
  const desktopHeroPosition = typeof desktopPositionRaw === 'string' && /^[0-9.%a-zA-Z ]{1,32}$/.test(desktopPositionRaw.trim())
    ? desktopPositionRaw.trim()
    : '50% 50%';
  const displayHeroImage = heroImage ?? mobileHeroImage ?? desktopHeroImage;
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

  // Growth-only pages. A starter store's nav hrefs stay the hash anchors and its
  // landing page is byte-identical to what it shipped before; the one exception
  // is a supporting route (/shop, /cart) that must resolve instead of bouncing
  // a shared link back to the landing.
  const growth = tier === 'growth';
  const requested = opts.resolution.page ?? null;
  const page: StorePage | null = growth
    ? requested
    : requested === 'shop' || requested === 'cart'
      ? requested
      : null;
  const categorySlug = page === 'category' ? opts.resolution.categorySlug ?? null : null;
  // A landing page highlights its first few pieces; a category page needs the
  // pieces in that category and nothing else.
  const featured = views.filter((v) => !v.outOfStock).slice(0, 6);

  // About copy is per store, from its theme object. Nothing shared, no filler:
  // a store that wrote none has no about page at all.
  const themeSource = readThemeObject(store.theme);
  const aboutRaw = typeof themeSource.about === 'string' ? themeSource.about.trim() : '';
  const about = aboutRaw ? aboutRaw.slice(0, 4000) : null;
  const displayNameRaw = typeof themeSource.display_name === 'string' ? themeSource.display_name.trim() : '';
  const displayName = displayNameRaw.slice(0, 60) || store.name;

  return {
    slug: store.slug,
    name: store.name,
    displayName,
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
    reviews: (opts.reviews ?? []).slice(0, 12),
    categories,
    hero: {
      eyebrow: store.name,
      lines,
      image: displayHeroImage,
      mobileImage: mobileHeroImage,
      desktopImage: desktopHeroImage,
      desktopPosition: desktopHeroPosition,
      imageAlt: views.find((v) => v.image)?.alt ?? store.name,
      lede,
    },
    seo: { title, description, canonical, ogImage: displayHeroImage },
    counts: {
      products: views.length,
      categories: categories.length,
      outOfStock: views.filter((v) => v.outOfStock).length,
      unpriced: views.filter((v) => !v.priced).length,
    },
    socials: socialLinks(store as unknown as Record<string, unknown>),
    about,
    page,
    categorySlug,
    categoryTitle: categorySlug ? categoryLabel(categorySlug) : null,
    nav: storeNav(store.slug, growth, opts.resolution.preview, about !== null),
    featured,
    demo: isDemoStore(store),
    bands: pickupCopy(store),
  };
}

/**
 * Is this store explicitly designated a demo?
 *
 * The authoritative flags are `stores.is_demo` (added by the migration in the
 * report; absent today) and the `demo` key in the store theme JSON. A store is
 * NOT a demo because of its slug, name, product count or missing content, and
 * `status = 'live'` never becomes a demo by accident.
 */
export function isDemoStore(store: Store): boolean {
  if (store.is_demo === true) return true;
  if (store.is_demo === false) return false;
  return readThemeObject(store.theme).demo === true;
}

/**
 * Public pickup copy, and only that.
 *
 * `stores.pickup_line` is admin free text: it has held the owner's private
 * notes ("You didn't leave me much to work with, should customers drop by you
 * school perhaps??"), so it is NEVER read here and never rendered publicly.
 * The one field this runtime treats as customer-facing is `pickup_note`
 * (opening/pickup hours). No static fallback copy is returned: a store without
 * its own hours simply has no pickup section.
 */
function pickupCopy(store: Store): {
  pickup: { hours: string };
  pickupSource: 'store' | 'none';
} {
  const hours = typeof store.pickup_note === 'string' ? store.pickup_note.trim() : '';
  return hours
    ? { pickup: { hours }, pickupSource: 'store' }
    : { pickup: { hours: '' }, pickupSource: 'none' };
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