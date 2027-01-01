/**
 * Data bridge for the approved ANAXX Wig Growth master template.
 *
 * The template in public/wig-growth/ is served byte-for-byte as it ships. Its
 * own loader (app/model.js, unmodified) fetches two URLs and validates the
 * response against a fixed contract:
 *
 *     fetch("/data/store.json")
 *     fetch("/data/catalogue.json")
 *
 * This module answers those two URLs for a real store, built from that store's
 * own row and its store_products rows, shaped key-for-key like the bundled
 * sample files, so the template needs no code change at all. Nothing here
 * writes markup or CSS: it is data, and only data.
 *
 * Two rules the template's validator enforces, which is why several fields are
 * derived rather than passed through:
 *
 *   - store.hero.lines, store.about.paragraphs, store.faq, store.delivery and
 *     store.description must be non-empty, or app/model.js throws and the whole
 *     page is blank. A store with no copy still gets its sections, filled with
 *     plain statements about how the store works (one click to WhatsApp).
 *   - every category.image and every product image must be a safe URL. A store
 *     that has no photograph for a tile gets the template's own strand mark,
 *     mounted inside its own tree, so the section renders instead of crashing
 *     or disappearing.
 *
 * The sample identity ("The Hair Edit" / "The Edit" / "Soft waves. Bold
 * presence.") and the sample catalogue are never emitted: every string here
 * comes from the store row, its products, or the neutral label table below.
 */
import { parsePalette, presetFor, isHex } from '../lib/theme';
import {
  heroDesktopImageFor,
  heroDesktopPositionFor,
  heroMobileImageFor,
  heroImageFor,
  heroImagesFor,
  heroPositionFor,
} from './hero-image';
import { isNewWithin } from './store-chrome';
import { normaliseWhatsAppNumber } from '../lib/whatsapp';
import { gallery, type Product, type Store, type StoreCategory } from '../lib/types';
import { placeholderSrc } from './no-image';

/**
 * Neutral UI labels, not brand copy. The template asks for four benefit tiles,
 * a featured heading and a hero button; a store owns none of those strings, so
 * they come from here rather than from the sample. They mirror the icons the
 * template pairs each tile with.
 */
const LABELS = {
  benefits: ['Style guide', 'Length & fit', 'Delivery service', 'Styling support'],
  featuredTitle: 'Featured pieces',
  heroButton: 'Shop all',
  eyebrowFallback: 'New in',
} as const;

/** Store-scoped template asset used when a category has no product photography. */
export function placeholderImage(mount: string): string {
  return `${mount}/assets/strand.svg`;
}

/** Strict copy of the template's safeUrl(): root-absolute or https, no spaces. */
export function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const url = value.trim();
  if (!url) return null;
  const ok = (/^\/(?!\/)/.test(url) || /^https:\/\//.test(url)) && !/[\\\s]/.test(url);
  return ok ? url : null;
}

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

/**
 * A stable id the template will accept. Its validator rejects anything that is
 * not lower-case kebab, and anything that shadows Object.prototype ("tostring",
 * "constructor"), so both are corrected here instead of failing the page.
 */
export function wigId(raw: unknown, fallback = 'item'): string {
  const base = String(raw ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
  const id = base && /^[a-z0-9]/.test(base) ? base : fallback;
  if (id in Object.prototype) return `x-${id}`;
  return ID_RE.test(id) ? id : fallback;
}

/** Message-safe international digits, or '' when the row has no number. */
export function wigWhatsapp(raw: unknown): string {
  return normaliseWhatsAppNumber(raw) ?? '';
}

/**
 * The template's theme contract is four hex colours plus two typeface tokens
 * ("editorial" / "studio" map to Cormorant Garamond and DM Sans, the approved
 * typefaces). Colours are read from the store's own theme JSON with a candidate
 * chain, because Anaxx palettes name their keys per preset (ink/forest/navy…).
 */
const NEUTRAL = {
  primary: '#2b2320',
  secondary: '#c19a6b',
  background: '#faf7f2',
  surface: '#ffffff',
} as const;

function hex(value: unknown, fallback: string): string {
  if (!isHex(value)) return fallback;
  const raw = String(value).trim();
  if (raw.length === 4 || raw.length === 5) {
    // #abc (and #abcd) shorthand, expanded so the template's 6-digit test holds.
    return `#${raw
      .slice(1)
      .split('')
      .slice(0, 3)
      .map((c) => c + c)
      .join('')}`.toLowerCase();
  }
  return raw.slice(0, 7).toLowerCase();
}

function pick(palette: Record<string, string>, keys: readonly string[]): unknown {
  for (const key of keys) {
    const value = palette[key];
    if (isHex(value)) return value;
  }
  return undefined;
}

function resolvedPalette(themeRaw: unknown): Record<string, string> {
  const p = parsePalette(themeRaw);
  const preset = presetFor(p);
  if (!preset) return p;
  return { ...preset.tokens, ...p };
}

export function wigPalette(themeRaw: unknown): {
  primary: string;
  secondary: string;
  background: string;
  surface: string;
  heading: string;
  body: string;
} {
  const p = resolvedPalette(themeRaw);
  return {
    primary: hex(pick(p, ['primary', 'ink', 'forest', 'forestDeep', 'navy', 'espresso', 'text']), NEUTRAL.primary),
    secondary: hex(pick(p, ['secondary', 'accent', 'champagne', 'amber', 'blush', 'sage']), NEUTRAL.secondary),
    background: hex(pick(p, ['background', 'cream', 'ivory', 'bg', 'paper', 'offwhite']), NEUTRAL.background),
    surface: hex(pick(p, ['surface', 'white', 'card']), NEUTRAL.surface),
    // The approved typefaces: never overridden here (owner rule: Cormorant
    // Garamond display, DM Sans body, not Anaxx Serif).
    heading: 'editorial',
    body: 'studio',
  };
}

const SOCIAL_LABELS: ReadonlyArray<readonly [keyof Store, string]> = [
  ['instagram_url', 'Instagram'],
  ['tiktok_url', 'TikTok'],
  ['facebook_url', 'Facebook'],
  ['x_url', 'X'],
];

function socialsOf(store: Store): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [column, label] of SOCIAL_LABELS) {
    const url = safeUrl(store[column]);
    if (url && url.startsWith('https://')) out[label] = url;
  }
  return out;
}

/** Price in major units, as a non-negative integer the template will accept. */
function amount(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return null;
  const rounded = Math.round(n);
  return Number.isSafeInteger(rounded) ? rounded : null;
}

/** The template has no stock count column upstream; stock_status is the truth. */
function stockFor(status: unknown): number {
  switch (String(status ?? '').toLowerCase()) {
    case 'in_stock':
      return 10;
    case 'low_stock':
      return 3;
    case 'out_of_stock':
      return 0;
    default:
      return 10;
  }
}

function firstRealImage(products: Product[]): string | null {
  for (const p of products) {
    for (const url of gallery(p)) {
      const safe = safeUrl(url);
      if (safe && safe.startsWith('https://')) return safe;
    }
  }
  return null;
}

function splitLines(text: string): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length > 1) return sentences.slice(0, 2);
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 3) return [text];
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')].filter(Boolean);
}

export interface WigCategory {
  id: string;
  name: string;
  image: string;
  caption: string;
}

export interface WigBridgeInput {
  store: Store;
  products: Product[];
  categories: StoreCategory[];
  /** Mounted base path of this store's tree, e.g. "/tpl/velora-hair-growth". */
  mount: string;
}

export interface WigBridgeOutput {
  store: Record<string, unknown>;
  catalogue: { categories: WigCategory[]; products: Array<Record<string, unknown>> };
}

/** Category names in the owner's order, then any product-only categories. */
function categoryNames(store: Store, products: Product[], rows: StoreCategory[], blankCopy = false): string[] {
  const out: string[] = [];
  const add = (raw: string | null | undefined) => {
    const name = String(raw ?? '').trim();
    if (!name) return;
    if (out.some((n) => n.toLowerCase() === name.toLowerCase())) return;
    out.push(name);
  };
  for (const row of rows) add(row.name);
  for (const p of products) add(p.category);
  if (!out.length && !blankCopy) add(store.name || 'Collection');
  return out;
}

export function buildWigBridge({ store, products, categories: rows, mount }: WigBridgeInput): WigBridgeOutput {
  let themeObject: Record<string, unknown> = {};
  if (store.theme && typeof store.theme === 'object') themeObject = store.theme as Record<string, unknown>;
  else if (typeof store.theme === 'string' && store.theme.trim().startsWith('{')) {
    try { themeObject = JSON.parse(store.theme) as Record<string, unknown>; } catch (e) { themeObject = {}; }
  }
  // The business name remains on the store row for metadata and administration.
  // Only the storefront-facing bridge uses the optional shorter display name.
  const configuredDisplayName = typeof themeObject.display_name === 'string' ? themeObject.display_name.trim().slice(0, 60) : '';
  const name = configuredDisplayName || String(store.name || '').trim() || store.slug;
  const blankCopy = themeObject.blankCopy === true;
  const tagline = String(store.tagline ?? '').trim();
  const whatsapp = wigWhatsapp(store.whatsapp_number);
  const socials = socialsOf(store);
  const currency = String(store.currency || products.find((p) => p.currency)?.currency || 'NGN')
    .trim()
    .toUpperCase();
  const locale = currency === 'NGN' ? 'en-NG' : currency === 'KES' ? 'en-KE' : 'en-US';

  /* ---- categories: use store photography where available; otherwise use the template's own mounted strand mark. ---- */
  const names = categoryNames(store, products, rows, blankCopy);
  const usedIds = new Set<string>();
  const categoryImage = (label: string): string | null => {
    // A category's own uploaded image always takes precedence over product photography.
    const categoryRow = rows.find((row) => String(row.name ?? '').trim().toLowerCase() === label.toLowerCase());
    const ownImage = safeUrl(categoryRow?.image_url);
    if (ownImage) return ownImage;
    for (const p of products) {
      if (String(p.category ?? '').trim().toLowerCase() !== label.toLowerCase()) continue;
      const first = gallery(p).map(safeUrl).find((u): u is string => Boolean(u));
      if (first) return first;
    }
    return null;
  };
  const catalogueCategories: WigCategory[] = names.map((label, index) => {
    let id = wigId(label, `category-${index + 1}`);
    let n = 2;
    while (usedIds.has(id)) id = `${wigId(label, 'category')}-${n++}`;
    usedIds.add(id);
    const count = products.filter((p) => String(p.category ?? '').trim().toLowerCase() === label.toLowerCase()).length;
    return {
      id,
      name: label,
      // No category photograph: use the template's own mark so the model contract always receives a safe URL.
      image: categoryImage(label) ?? placeholderImage(mount),
      caption: count === 1 ? '1 piece' : `${count} pieces`,
    };
  });
  const idForName = new Map(catalogueCategories.map((c) => [c.name.toLowerCase(), c.id]));

  /* ---- products ---- */
  const usedProductIds = new Set<string>();
  const catalogueProducts: Array<Record<string, unknown>> = [];
  for (const p of products) {
    const price = amount(p.price);
    const was = amount(p.price_was);
    // The template cannot price a product without a number, and a ₦0 unit is a
    // lie. Such a row is left out rather than rendered wrong.
    if (price === null) continue;

    const productName = String(p.name ?? '').trim();
    if (!productName) continue;

    let id = wigId(productName, `piece-${catalogueProducts.length + 1}`);
    let n = 2;
    while (usedProductIds.has(id)) id = `${wigId(productName, 'piece')}-${n++}`;
    usedProductIds.add(id);

    const images = gallery(p)
      .map(safeUrl)
      .filter((u): u is string => Boolean(u))
      .slice(0, 5)
      .map((src) => ({ src, alt: productName }));
    // A product published before it has a photograph still has to render. One
    // neutral runtime-owned tile keeps the template's contract (at least one
    // safe image URL, no empty gallery) without borrowing anyone's picture.
    if (!images.length) images.push({ src: placeholderSrc(mount), alt: productName });

    const categoryName =
      names.find((label) => label.toLowerCase() === String(p.category ?? '').trim().toLowerCase()) ??
      catalogueCategories[0]?.name ??
      name;

    // price_was is the higher, pre-discount figure upstream; the template calls
    // the higher figure price and the current one salePrice.
    const onSale = was !== null && was > price;

    catalogueProducts.push({
      id,
      name: productName,
      price: onSale ? was : price,
      ...(onSale ? { salePrice: price } : {}),
      // The featured rail is a four-up grid; the owner's first four pieces in
      // sort order fill it. No is_new column exists upstream.
      featured: catalogueProducts.length < 4,
      isNew: isNewWithin(p.created_at),
      createdAt: p.created_at ?? null,
      category: idForName.get(categoryName.toLowerCase()) ?? catalogueCategories[0]?.id ?? 'collection',
      // No merchandising collection column exists upstream. Empty means the
      // template's chips row is simply empty, never a guessed collection.
      collections: [] as string[],
      description: String(p.description ?? '').trim(),
      images,
      stock: stockFor(p.stock_status),
      // Preserve the vendor's selectable option groups for the Growth template.
      specs: {} as Record<string, string>,
      variants: Array.isArray(p.variants) ? p.variants : [],
    });
  }

// A dedicated wordmark asset is separate from the optional circular logo.
function wordmarkImageFor(themeRaw: unknown): string | null {
  let theme: Record<string, unknown> = {};
  if (themeRaw && typeof themeRaw === 'object') theme = themeRaw as Record<string, unknown>;
  else if (typeof themeRaw === 'string' && themeRaw.trim().startsWith('{')) {
    try { theme = JSON.parse(themeRaw) as Record<string, unknown>; } catch { theme = {}; }
  }
  return safeUrl(theme.wordmark_image_url) ?? null;
}

// The store's own wording, from theme.copy or flat theme.copy_* keys.
function storeCopy(themeRaw: unknown): Record<string, string> {
  let theme: Record<string, unknown> = {};
  if (themeRaw && typeof themeRaw === 'object') theme = themeRaw as Record<string, unknown>;
  else if (typeof themeRaw === 'string' && themeRaw.trim().startsWith('{')) {
    try { theme = JSON.parse(themeRaw) as Record<string, unknown>; } catch (e) { theme = {}; }
  }
  const out: Record<string, string> = {};
  const flat = (k: string): string | null => {
    const v = theme['copy_' + k];
    return typeof v === 'string' ? v.trim() : null;
  };
  const nestedRaw = theme.copy;
  let nested: Record<string, unknown> = {};
  if (nestedRaw && typeof nestedRaw === 'object') nested = nestedRaw as Record<string, unknown>;
  else if (typeof nestedRaw === 'string' && nestedRaw.trim().startsWith('{')) {
    try { nested = JSON.parse(nestedRaw) as Record<string, unknown>; } catch (e) { nested = {}; }
  }
  const keys = ['heroTitle','heroSub','tagline','aboutTitle','aboutBody','announce','footerBlurb','contactLine','heroEyebrow','heroButton','featuredTitle','wordmark','wordmarkAccent','benefit1','benefit2','benefit3','benefit4','email','hours','location'];
  for (const key of keys) {
    const direct = flat(key);
    if (direct !== null) { out[key] = direct; continue; }
    if (Object.prototype.hasOwnProperty.call(nested, key) && typeof nested[key] === 'string') {
      out[key] = String(nested[key]).trim();
    }
  }
  return out;
}
  /* ---- editorial blocks the store owns no columns for ---- */
  const own = storeCopy(store.theme);
  const ownHero = heroImageFor(store.theme) || null;
  const brandDescriptor = own.wordmarkAccent || own.tagline || tagline;
  const heroImage = firstRealImage(products);
  const heroImages = heroImagesFor(store.theme, ownHero ?? heroImage ?? '');
  // The Growth template requires both primary hero and About images, even when
  // a store has no products yet. A mobile-only or desktop-only hero upload is
  // still valid primary artwork; otherwise use the runtime-owned neutral mark.
  const primaryHeroImage =
    heroImages.center ||
    ownHero ||
    heroImage ||
    heroMobileImageFor(store.theme) ||
    heroDesktopImageFor(store.theme) ||
    placeholderImage(mount);
  const heroLines = own.heroTitle ? splitLines(own.heroTitle) : tagline ? splitLines(tagline) : [name];
  const description = own.heroSub || tagline || (blankCopy ? name : `${name} · order on WhatsApp.`);
  const contact =
    own.contactLine || String(store.pickup_note ?? '').trim() ||
    (blankCopy ? '' : `Message ${name} on WhatsApp and we will help you choose the piece, length and fit.`);
  const delivery =
    String(store.pickup_line ?? '').trim() ||
    String(store.pickup_note ?? '').trim() ||
    (blankCopy ? 'Delivery details are confirmed on WhatsApp.' : 'Confirm dispatch time and delivery fees on WhatsApp before you pay. Delivery is not included in the subtotal.');
  const aboutBody = own.aboutBody
    ? own.aboutBody.split(/\n{2,}/).map((t) => t.trim()).filter(Boolean)
    : [];
  const aboutParagraphs = aboutBody.length
    ? aboutBody
    : [blankCopy ? name : (tagline || `${name} is on WhatsApp for orders and questions.`)];
  if (!aboutBody.length && contact) aboutParagraphs.push(contact);

  const promoCategory = catalogueCategories[1];
  const promoImage = promoCategory ? categoryImage(promoCategory.name) : null;

  const faq = [
    {
      question: 'How do I order?',
      answer: `Add each piece to your bag, then send the prepared message on WhatsApp. ${name} confirms availability and the total, including delivery, before you pay.`,
    },
    ...(whatsapp
      ? [
          {
            question: 'Can I ask a question before I order?',
            answer: `Yes. Message ${name} on WhatsApp with the piece you like and your preferred length or fit.`,
          },
        ]
      : []),
    { question: 'How is delivery handled?', answer: delivery },
  ];

  const storeJson: Record<string, unknown> = {
    id: wigId(store.id ? `${store.slug}-${store.id}` : store.slug, 'store'),
    /*
     * preview:true in the template means "no messaging connected": it blanks the
     * WhatsApp number and labels the contact page as a preview studio. That is
     * the right rendering for a store with no usable number, and the only
     * alternative (preview:false with an empty number) makes app/model.js throw
     * and takes the whole page down. So preview tracks the number, honestly.
     */
    preview: !whatsapp,
    name,
    wordmark: own.wordmark || name,
    // The accent beside the wordmark is a short descriptor; a long tagline
    // would break the header, so it is left empty rather than truncated.
    submark: brandDescriptor && brandDescriptor.length <= 28 ? brandDescriptor : '',
    // A logo is optional brand content. Never substitute a decorative mark;
    // the template conditionally renders the image only when this URL exists.
    logo: safeUrl(store.logo_url) ?? '',
    wordmarkImage: wordmarkImageFor(store.theme) ?? '',
    tagline: own.tagline || tagline || (blankCopy ? '' : description),
    description,
    theme: wigPalette(store.theme),
    whatsapp,
    email: own.email || '',
    socials,
    location: own.location || String(store.pickup_line ?? '').trim(),
    hours: own.hours || '',
    currency,
    locale,
    contact,
    // One true line keeps the announcement bar the reference shows. There is no
    // announcement column upstream, so it states how this store takes orders.
    announcements: own.announce ? [own.announce] : blankCopy ? [] : [whatsapp ? `Order on WhatsApp · ${name}` : name],
    hero: {
      eyebrow: own.heroEyebrow || (blankCopy ? '' : LABELS.eyebrowFallback),
      lines: heroLines,
      description,
      // Real store photography only; an empty image leaves the hero's designed
      // surface visible rather than displaying a generic placeholder mark.
      image: primaryHeroImage,
      images: heroImages,
      alt: ownHero ? `${name} hero image` : heroImage ? `${name} piece` : `${name} collection`,
      position: heroPositionFor(store.theme),
      desktopImage: heroDesktopImageFor(store.theme),
      mobileImage: heroMobileImageFor(store.theme),
      desktopPosition: heroDesktopPositionFor(store.theme),
      button: own.heroButton || LABELS.heroButton,
    },
    benefits: blankCopy ? [own.benefit1, own.benefit2, own.benefit3, own.benefit4].filter(Boolean) : [own.benefit1, own.benefit2, own.benefit3, own.benefit4].map((v, i) => v || LABELS.benefits[i]),
    featuredTitle: own.featuredTitle || (blankCopy ? '' : LABELS.featuredTitle),
    ...(promoCategory && promoImage
      ? {
          promotion: {
            title: promoCategory.name,
            body: promoBody(promoCategory),
            image: promoImage,
            alt: `${promoCategory.name} at ${name}`,
            collection: promoCategory.name,
            button: `Explore ${promoCategory.name}`.slice(0, 40),
          },
        }
      : {}),
    about: {
      title: (own.aboutTitle || (blankCopy ? '' : `About ${name}`)).slice(0, 60),
      image: primaryHeroImage,
      alt: ownHero ? `${name} hero image` : heroImage ? `${name} piece` : `${name} collection`,
      paragraphs: aboutParagraphs,
    },
    faq,
    delivery,
    policies: [] as unknown[],
    /* pages.js already prints `© <year> <store.name>` itself, so this stays a
       plain closing line; repeating the copyright here rendered as
       "© 2026 Velora Hair© 2026 Velora Hair". */
    footer: own.footerBlurb || '',
  };

  return { store: storeJson, catalogue: { categories: catalogueCategories, products: catalogueProducts } };
}

function promoBody(category: WigCategory): string {
  return `${category.caption} in ${category.name.toLowerCase()}.`;
}
