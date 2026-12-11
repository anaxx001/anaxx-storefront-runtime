/**
 * URL shapes for the runtime. One module so a link built in markup, in the
 * client, or in the worker cannot disagree about where a product lives.
 *
 *   store:   /s/<slug>
 *   product: /s/<slug>/p/<productId>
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

/** Segments after /s/ for a path-based tenant. Used by the resolver. */
export function splitTenantPath(pathname: string): string[] {
  const raw = pathname.startsWith(PATH_PREFIX) ? pathname.slice(PATH_PREFIX.length) : '';
  return raw.split('/').filter((part) => part !== '');
}
