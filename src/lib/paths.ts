/**
 * URL shapes for the runtime. One module so a link built in markup, in the
 * client, or in the worker cannot disagree about where a product lives.
 *
 *   store:      /s/<slug>                 landing (hero + highlights)
 *   shop:        /s/<slug>/shop            growth only
 *   categories:  /s/<slug>/categories      growth only
 *   category:    /s/<slug>/c/<catSlug>     growth only
 *   cart:        /s/<slug>/cart            growth only
 *   product:     /s/<slug>/p/<productId>
 *
 * Starter stores keep the single-page document: their internal links are the
 * hash anchors the page really renders. Growth stores get the pages above and
 * the same helpers return those page paths instead, so one call site can serve
 * both tiers without knowing which tier it is on.
 */

import { PATH_PREFIX } from '../config/runtime';

export function storePath(slug: string): string {
  return `${PATH_PREFIX}${encodeURIComponent(slug)}`;
}

export function productPath(slug: string, productId: string): string {
  return `${storePath(slug)}/p/${encodeURIComponent(productId)}`;
}

export function previewQuery(preview: boolean): string {
  return preview ? '?preview=1' : '';
}

/** Store home, keeping ?preview=1 alive so a draft preview stays navigable. */
export function storeHref(slug: string, preview = false): string {
  return `${storePath(slug)}${previewQuery(preview)}`;
}

/** Product page, same preview rule. */
export function productHref(slug: string, productId: string, preview = false): string {
  return `${productPath(slug, productId)}${previewQuery(preview)}`;
}

export function cartHref(slug: string, preview = false): string {
  return `${storeHref(slug, preview)}#cart`;
}

/* ── growth pages ─────────────────────────────────────────────────────── */

export function shopPath(slug: string): string {
  return `${storePath(slug)}/shop`;
}

export function categoriesPath(slug: string): string {
  return `${storePath(slug)}/categories`;
}

export function categoryPath(slug: string, categorySlug: string): string {
  return `${storePath(slug)}/c/${encodeURIComponent(categorySlug)}`;
}

export function cartPath(slug: string): string {
  return `${storePath(slug)}/cart`;
}

/** Growth: the store's own about page. Only linked when the owner wrote one. */
export function aboutPath(slug: string): string {
  return `${storePath(slug)}/about`;
}

/** Growth: the store's contact page (WhatsApp, hours, socials it actually has). */
export function contactPath(slug: string): string {
  return `${storePath(slug)}/contact`;
}

function pageHref(path: string, preview: boolean): string {
  return `${path}${previewQuery(preview)}`;
}

/** Every in-store destination a nav can point at, per tier. */
export interface StoreNav {
  home: string;
  shop: string;
  categories: string;
  cart: string;
  contact: string;
  /** Growth only, and only when the store supplied about copy. */
  about: string | null;
  /** true when the hrefs above are real pages, not hash anchors */
  pages: boolean;
}

/**
 * Growth: separate pages. Starter: the hash anchors the single page renders,
 * byte for byte what it shipped before the growth pages existed.
 */
export function storeNav(slug: string, growth: boolean, preview = false, hasAbout = false): StoreNav {
  const home = storeHref(slug, preview);
  if (growth) {
    return {
      home,
      shop: pageHref(shopPath(slug), preview),
      categories: pageHref(categoriesPath(slug), preview),
      cart: pageHref(cartPath(slug), preview),
      contact: pageHref(contactPath(slug), preview),
      about: hasAbout ? pageHref(aboutPath(slug), preview) : null,
      pages: true,
    };
  }
  return {
    home,
    shop: `${home}#collection`,
    categories: `${home}#categories`,
    cart: `${home}#cart`,
    contact: `${home}#contact`,
    about: null,
    pages: false,
  };
}

/** A category's destination: its own page on growth, the chips on starter. */
export function categoryHref(slug: string, categorySlug: string, growth: boolean, preview = false): string {
  return growth
    ? pageHref(categoryPath(slug, categorySlug), preview)
    : `${storeHref(slug, preview)}#collection`;
}

/** Segments after /s/ for a path-based tenant. Used by the resolver. */
export function splitTenantPath(pathname: string): string[] {
  const raw = pathname.startsWith(PATH_PREFIX) ? pathname.slice(PATH_PREFIX.length) : '';
  return raw.split('/').filter((part) => part !== '');
}
