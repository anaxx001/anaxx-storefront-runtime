import { featuresForTier, resolveTier, buildTheme, type Features, type StoreTheme } from './theme';
import { formatMinor, discountPercent } from './format';
import { groupByCategory, gallery, isLowStock, isOutOfStock, primaryImage, type Product, type Store } from './types';
import type { Resolution, Tier } from './resolve';
import { buildOrderUrl, buildStoreContactUrl, normaliseWhatsAppNumber } from './whatsapp';

export interface ProductView {
  id: string;
  name: string;
  description: string | null;
  category: string;
  price: number;
  priceWas: number | null;
  priceLabel: string;
  priceWasLabel: string | null;
  discount: number | null;
  image: string | null;
  images: string[];
  outOfStock: boolean;
  lowStock: boolean;
  orderUrl: string | null;
  alt: string;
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
  currency: string;
  preview: boolean;
  tier: Tier;
  tierSource: string;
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
  counts: { products: number; categories: number; outOfStock: number };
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

export function buildViewModel(
  store: Store,
  products: Product[],
  opts: { resolution: Resolution; tierOverride?: Tier | null }
): ViewModel {
  const theme = buildTheme(store.theme);
  const { tier, source } = resolveTier({
    slug: store.slug,
    dbTier: store.tier,
    override: opts.tierOverride ?? opts.resolution.tierOverride,
  });
  const features = featuresForTier(tier);
  const currency = store.currency || 'NGN';
  const groups = groupByCategory(products);

  const views: ProductView[] = products.map((p) => {
    const priceLabel = formatMinor(Number(p.price), p.currency || currency);
    const priceWas = p.price_was == null ? null : Number(p.price_was);
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      category: (p.category || '').trim() || 'Collection',
      price: Number(p.price),
      priceWas,
      priceLabel,
      priceWasLabel: priceWas && priceWas > Number(p.price) ? formatMinor(priceWas, p.currency || currency) : null,
      discount: discountPercent(Number(p.price), priceWas),
      image: primaryImage(p),
      images: gallery(p),
      outOfStock: isOutOfStock(p),
      lowStock: isLowStock(p),
      orderUrl: outOfStockSafeOrder(p, store, priceLabel),
      alt: p.name,
    };
  });

  const categories: CategoryView[] = groups.map((g) => ({
    category: g.category,
    slug: slugifyCategory(g.category),
    count: g.products.length,
  }));

  const heroImage = views.find((v) => v.image)?.image ?? null;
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

  return {
    slug: store.slug,
    name: store.name,
    tagline: store.tagline,
    logoUrl: store.logo_url,
    status: store.status || 'live',
    currency,
    preview: opts.resolution.preview,
    tier,
    tierSource: source,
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
    },
  };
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
