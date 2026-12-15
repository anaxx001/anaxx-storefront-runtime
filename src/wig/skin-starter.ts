/**
 * Serves the approved ANAXX LUXURY SKINCARE STARTER master template, file for
 * file. Sibling of src/wig/skin.ts (growth), same contract, leaner template.
 *
 *   1. the tree is public/skin-starter/, copied verbatim from the template's own
 *      `npm run build` output (sha256 manifest in the port test),
 *   2. it is a compiled React app whose per-store seam is one minified config
 *      object plus its router basename, both rewritten in memory. Its catalogue
 *      is compiled in (`catalogueSource:"local"`): the starter is a browsing
 *      storefront, and per-store products are the growth template's job,
 *   3. per-store copy comes from the store's own theme (`copy_*` fields, see
 *      src/wig/skin-copy.ts) and the palette from src/wig/skin-palette.ts,
 *   4. ?preview=1 resolves drafts under the service credential, exactly as the
 *      wig layer and the growth layer do.
 *
 * Paths: a store lives at /s/<slug>, so this template mounts at
 * /tpl-skin-starter/<slug> (growth: /tpl-skin/, wig growth: /tpl/, wig starter:
 * /tpl-starter/).
 */

import { fetchStoreBySlug, fetchStoreTier } from '../lib/api';
import { storeGate } from '../lib/gate';
import { isSkinStarter, parsePalette, resolveTier } from '../lib/theme';
import type { Store } from '../lib/types';
import { rewriteTreeRefs, storeTitle, type WigEnv } from './serve';
import { skinCopyReplacements } from './skin-copy';
import { skinPalette } from './skin-palette';

/** Directory inside dist/ holding the copied template build. */
export const SKIN_STARTER_TREE = 'skin-starter';

const MOUNT_RE = /^\/tpl-skin-starter\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(.+)$/;

export function skinStarterPublicPathFor(slug: string): string {
  return `/s/${slug}`;
}

export function skinStarterMountFor(slug: string): string {
  return `/tpl-skin-starter/${slug}`;
}

/** Marker `skin-starter` AND starter tier. Both, never either. */
export function isSkinStarterTenant(store: Store): boolean {
  if (!isSkinStarter(store.theme)) return false;
  const { tier } = resolveTier({ slug: store.slug, dbTier: store.tier });
  return tier === 'starter';
}

/* ------------------------------------------------------------ substitutions */

function js(v: string | null | undefined): string {
  return JSON.stringify(v == null ? '' : v);
}

function digits(raw: string | null | undefined): string {
  return (raw || '').replace(/[^\d]/g, '');
}

function setConfigString(text: string, key: string, value: string): string {
  const re = new RegExp(`(\\b${key}:)("(?:[^"\\\\]|\\\\.)*")`);
  if (!re.test(text)) return text;
  return text.replace(re, `$1${js(value)}`);
}

function setPaletteTokens(text: string, palette: Record<string, string>): string {
  let out = text;
  for (const [key, hex] of Object.entries(palette)) {
    const re = new RegExp(`(\\b${key}:)"#[0-9A-Fa-f]{3,8}"`);
    if (re.test(out)) out = out.replace(re, `$1${js(hex)}`);
  }
  return out;
}

/**
 * The template mounts <BrowserRouter> with no basename, so on /s/<slug> its
 * route table would match nothing. In the compiled bundle that prop is
 * `basename:t="/"` (exactly one occurrence).
 */
export function applySkinStarterBasename(text: string, basename: string): string {
  return text.replace('basename:t="/"', `basename:t=${JSON.stringify(basename)}`);
}

/**
 * The whole per-store bundle rewrite, in order: sample copy, sample brand,
 * identity, palette, router basename. String swaps only; the file on disk and
 * its sha256 stay identical.
 */
export function applySkinStarterBundle(text: string, store: Store, origin: string): string {
  const name = (store.name || '').trim();
  const number = digits(store.whatsapp_number);
  const currency = (store.currency || 'NGN').trim() || 'NGN';
  const palette = skinPalette(store.theme);
  const copy = parsePalette(store.theme);
  const supplied = (k: string): string => {
    const v = copy[`copy_${k}`] ?? copy[k];
    return typeof v === 'string' ? v.trim() : '';
  };

  let out = text;

  // 1. sample marketing copy
  for (const { sample, value } of skinCopyReplacements(store.theme)) {
    if (out.includes(sample)) out = out.split(sample).join(value);
  }

  // 2. the sample brand name, wherever a literal still carries it
  if (name) {
    const safe = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    out = out.split('AUREUM SKIN').join(safe);
    const wordmark = supplied('wordmark') || name;
    out = out.split('AUREUM').join(wordmark.replace(/\\/g, '\\\\').replace(/"/g, '\\"'));
    const ritual = supplied('floatingLabel') || `The ${wordmark} Ritual`;
    out = out.split('The Aureum Ritual').join(ritual.replace(/\\/g, '\\\\').replace(/"/g, '\\"'));
  }

  // 3. identity
  out = setConfigString(out, 'slug', store.slug);
  if (name) out = setConfigString(out, 'name', name);
  if (number) {
    out = setConfigString(out, 'whatsappNumber', number);
    out = setConfigString(out, 'whatsappDisplay', `+${number}`);
  }
  out = setConfigString(out, 'currency', currency);
  out = setConfigString(out, 'currencySymbol', currency === 'NGN' ? '\u20a6' : '$');
  out = setConfigString(out, 'locale', currency === 'NGN' ? 'en-NG' : 'en');
  // Another business's contact details never ship for a real store.
  out = setConfigString(out, 'email', supplied('email'));
  out = setConfigString(out, 'recipientEmail', supplied('email'));
  out = setConfigString(out, 'address', supplied('address'));
  out = setConfigString(out, 'hours', supplied('hours'));
  out = setConfigString(out, 'siteUrl', supplied('siteUrl') || `${origin}${skinStarterPublicPathFor(store.slug)}`);
  out = out.split('https://aureum-skin.example.com').join(`${origin}${skinStarterPublicPathFor(store.slug)}`);

  // 4. palette
  out = setPaletteTokens(out, palette);

  // 5. route table
  out = applySkinStarterBasename(out, skinStarterPublicPathFor(store.slug));

  // 6. the sample demo number must not survive anywhere
  out = out.split('2348000000000').join(number);

  return out;
}

/* ------------------------------------------------------------------- assets */

const TEXT_EXT = new Set(['.html', '.js', '.css', '.json', '.webmanifest']);

function extOf(pathname: string): string {
  const dot = pathname.lastIndexOf('.');
  return dot === -1 ? '' : pathname.slice(dot).toLowerCase();
}

function isBundle(rest: string): boolean {
  return /^assets\/index-[A-Za-z0-9_-]+\.js$/.test(rest);
}

function notFound(why: string): Response {
  return new Response(why, {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  });
}

async function readStarterAsset(
  env: WigEnv,
  rest: string,
  store: Store,
  origin: string,
  assetMount: string
): Promise<Response | null> {
  if (!rest || rest.includes('..') || rest.startsWith('/')) return null;

  const upstream = new Request(new URL(`/${SKIN_STARTER_TREE}/${rest}`, origin).toString(), {
    method: 'GET',
  });
  const res = await env.ASSETS.fetch(upstream);
  if (!res.ok) return null;

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('cache-control', 'public, max-age=300');

  if (!TEXT_EXT.has(extOf(rest))) return new Response(res.body, { status: 200, headers });

  let text = rewriteTreeRefs(await res.text(), assetMount);
  text = text.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  if (isBundle(rest)) text = applySkinStarterBundle(text, store, origin);
  return new Response(text, { status: 200, headers });
}

/* ------------------------------------------------------------------- routes */

export async function skinStarterRoute(
  request: Request,
  url: URL,
  env: WigEnv
): Promise<Response | null> {
  const match = MOUNT_RE.exec(url.pathname);
  if (!match) return null;

  const slug = match[1] as string;
  const rawRest = match[2] as string;
  const pathPreview = rawRest.startsWith('p/');
  const rest = pathPreview ? rawRest.slice(2) : rawRest;
  const mount = skinStarterMountFor(slug);
  const preview = pathPreview || url.searchParams.get('preview') === '1';

  const svc = typeof env.SUPABASE_SERVICE_KEY === 'string' ? env.SUPABASE_SERVICE_KEY.trim() : '';
  const auth = preview && svc ? { key: svc } : undefined;

  let store = await fetchStoreBySlug(slug, auth);
  if (store && !store.tier && svc) {
    const tier = await fetchStoreTier(slug, { key: svc });
    if (tier) store = { ...store, tier };
  }
  if (!store) return notFound('No such store.');
  if (!storeGate(store.status, preview).allow) return notFound('Store is not published.');
  if (!isSkinStarterTenant(store)) return notFound('Store is not on the skincare starter template.');

  const assetMount = preview ? `${mount}/p` : mount;
  const asset = await readStarterAsset(env, rest, store, url.origin, assetMount);
  return asset ?? notFound('No such template file.');
}

/** The store's page: the template's own index.html, repointed at its mount. */
export async function skinStarterPageResponse(
  env: WigEnv,
  store: Store,
  origin: string,
  preview = false
): Promise<Response> {
  const mount = skinStarterMountFor(store.slug);
  const assetMount = preview ? `${mount}/p` : mount;
  const res = await env.ASSETS.fetch(
    new Request(new URL(`/${SKIN_STARTER_TREE}/index.html`, origin).toString(), { method: 'GET' })
  );
  if (!res.ok) {
    return new Response('The skincare starter template is not in this build.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  let html = rewriteTreeRefs(await res.text(), assetMount);
  html = html.replace(/(["'(])\/favicon\.svg/g, `$1${assetMount}/favicon.svg`);
  html = storeTitle(html, store.name || 'Store');
  html = html.split('https://aureum-skin.example.com').join(`${origin}${skinStarterPublicPathFor(store.slug)}`);
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  html = html.replace(
    /(<meta\s+(?:property|name)\s*=\s*"og:site_name"[^>]*?content\s*=\s*")[^"]*(")/i,
    `$1${esc(store.name || '')}$2`
  );
  const tagline = (store.tagline || '').trim();
  if (tagline) {
    html = html.replace(
      /(<meta\s+name\s*=\s*"description"[^>]*?content\s*=\s*")[^"]*(")/i,
      `$1${esc(tagline)}$2`
    );
    html = html.replace(
      /(<meta\s+property\s*=\s*"og:description"[^>]*?content\s*=\s*")[^"]*(")/i,
      `$1${esc(tagline)}$2`
    );
  }
  const palette = skinPalette(store.theme);
  const chrome = palette.champagne || palette.accent;
  if (chrome) {
    html = html.replace(
      /(<meta\s+name\s*=\s*"theme-color"[^>]*?content\s*=\s*")[^"]*(")/i,
      `$1${chrome}$2`
    );
  }

  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-anaxx-render': 'skin-starter-template',
      'x-anaxx-layer': 'skin-starter',
      'x-anaxx-store': store.slug,
    },
  });
}
