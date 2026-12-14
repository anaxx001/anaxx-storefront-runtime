import { esc, attrUrl, waIcon } from './markup';
import { themeStyleAttr, type StoreTheme } from '../lib/theme';
import type { ViewModel } from '../lib/view-model';
import { BASE_DOMAINS } from '../config/runtime';
import { CRITICAL_CSS } from './critical-css.generated';
import { CLIENT_SCRIPT } from './asset-manifest.generated';
import { WIG_FONTS_CSS } from './wig-fonts.generated';

/* Injected at build time (scripts/build.mjs) so the first paint needs no CSS
   request. The full sheet then loads async and takes over. */
export { CRITICAL_CSS };

export interface Seo {
  title: string;
  description: string;
  canonical: string;
  image: string | null;
  robots: string;
}

export interface DocumentOptions {
  /**
   * True only when the store is explicitly designated a demo (stores.is_demo,
   * or the `demo` key in its theme). A live store never gets this badge, and a
   * preview session is signalled by the preview banner, not by this badge.
   */
  demo?: boolean;
  seo: Seo;
  theme: StoreTheme | null;
  body: string;
  /** Non-null only on store pages; enables the retry path templates. */
  templates?: { skeleton: string; error: string } | null;
  /** Preview banner markup, only when preview=1. */
  banner?: string;
  status?: 'ok' | 'error' | 'missing' | 'unavailable' | 'empty';
  preview?: boolean;
  /** 'growth' opts the document into the luxury layer; starter stays untouched. */
  tier?: string | null;
}

/* ── fictional-demo disclosure ────────────────────────────────────
   Every store this runtime renders is a fictional concept store built to
   show the service, never a real client shop. The label lives in the
   document shell, so it is present on the store page, the product page and
   every store-context error page without a route change; the client only
   ever swaps #app, so a retry cannot lose it. */

export const DEMO_BADGE_TEXT = 'Demo store · Fictional concept';

/* The badge ships with the markup, not in app.css: the disclosure has to reach
   every store document including the ones the shell renders on its own
   (missing, unavailable, error), where the full sheet may never parse. It is
   ~1.4KB, rides in the head of the one document that needs it, and leaves the
   shared stylesheet untouched. Colours come from the store's own --ink/--bg
   tokens, so it reads as chrome on every preset. */
export const DEMO_BADGE_CSS = `.demobadge{position:fixed;left:calc(12px + env(safe-area-inset-left,0px));right:auto;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:80;display:inline-flex;align-items:center;gap:6px;max-width:60vw;padding:4px 9px;border-radius:999px;background:color-mix(in srgb,var(--ink,#111) 94%,transparent);color:var(--bg,#fff);opacity:.85;font-family:var(--font-body,system-ui,sans-serif);font-size:.56rem;line-height:1;letter-spacing:.07em;text-transform:uppercase;font-weight:600;white-space:nowrap;overflow:hidden;pointer-events:none;user-select:none;-webkit-user-select:none;box-shadow:0 4px 14px -10px rgba(0,0,0,.5)}
.demobadge__dot{width:5px;height:5px;flex:0 0 auto;border-radius:50%;background:currentColor;opacity:.75}
.demobadge__text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.demobadge__sep{opacity:.6;padding:0 1px}
@media (max-width:859px){.demobadge{bottom:calc(82px + env(safe-area-inset-bottom,0px))}}
body.nav-open .demobadge,body.cart-open .demobadge{bottom:calc(12px + env(safe-area-inset-bottom,0px))}
body.has-pdbuy .demobadge{bottom:calc(78px + env(safe-area-inset-bottom,0px))}
@media (max-width:380px){.demobadge{font-size:.53rem;padding:3px 8px;gap:5px;max-width:66vw}}
@media print{.demobadge{position:static;display:block;margin:8px 0 0;max-width:none;background:none;color:#000;box-shadow:none;opacity:1}}`;

export function demoBadge(): string {
  return `<style data-demo-badge-css>${DEMO_BADGE_CSS}</style>
<aside class="demobadge" data-demo-badge role="note" aria-label="Demo store. A fictional concept storefront built by Anaxx Commerce, not a real shop.">
  <span class="demobadge__dot" aria-hidden="true"></span>
  <span class="demobadge__text">Demo store <span class="demobadge__sep" aria-hidden="true">·</span> Fictional concept</span>
</aside>`;
}

export function documentShell(o: DocumentOptions): string {
  const t = o.theme;
  const style = t ? themeStyleAttr(t) : '';
  const bodyClass = [o.preview ? 'has-preview' : '', o.status && o.status !== 'ok' ? `is-${o.status}` : '']
    .filter(Boolean)
    .join(' ');
  const og = o.seo.image
    ? `<meta property="og:image" content="${esc(o.seo.image)}">
<meta name="twitter:image" content="${esc(o.seo.image)}">`
    : '';
  // The tier rides on <html> so every growth-only rule can be scoped to
  // [data-tier='growth'] in one place, and a starter document carries no
  // extra hook at all (its markup and paint stay exactly as they were).
  //
  // The stylesheet rides inline in this document, not as a <link>. That is a
  // deliberate cache decision: the sheet is ~86 KB, it ships in the same
  // response as the markup that needs it (no extra round trip before first
  // paint), and it can never be pinned by a device, because the response that
  // carries it is `max-age=0` and revalidates on every visit. The old
  // /assets/app.css is kept only as a clone-and-inspect file; it is served
  // must-revalidate, and the cacheable copy is content-addressed
  // (CRITICAL_CSS_FILE in the generated asset manifest).
  const tierAttr = o.tier === 'growth' ? ' data-tier="growth"' : '';
  // The Wig Growth master template is opt-in per store (its own theme names it),
  // so this hook and its font set only ever appear in a document that asked for
  // them. The typefaces are vendored in public/fonts; the @font-face rules are
  // inlined here so an opt-in store pays no extra round trip before first paint.
  const wig = t?.wigMaster === true && o.tier === 'growth';
  const wigAttr = wig ? ' data-wig="master"' : '';
  const wigFonts = wig ? `<style data-wig-fonts>${WIG_FONTS_CSS}</style>` : '';
  const wigStylesheet = wig ? '<link rel="stylesheet" href="/assets/wig-master.css">' : '';
  const wigTokens = wig && t ? `<style data-wig-theme>:root{--espresso:${esc(t.ink)};--espresso-soft:${esc(t.inkSoft)};--champagne:${esc(t.accent)};--champagne-deep:${esc(t.accentDeep)};--rose:${esc(t.accent)};--beige:${esc(t.surface)};--ivory:${esc(t.bg)};--white:${esc(t.surface)};--paper:${esc(t.bg)};--wash:${esc(t.heroBg)};--ink:${esc(t.ink)};--ink-muted:${esc(t.inkSoft)};--line:${esc(t.line)};--line-strong:${esc(t.lineStrong)};--radius:${esc(t.radius)};--font-display:${esc(t.displayFont)};--font-body:${esc(t.bodyFont)}}</style>` : '';
  return `<!doctype html>
<html lang="en"${style}${tierAttr}${wigAttr}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(o.seo.title)}</title>
<meta name="description" content="${esc(o.seo.description)}">
<meta name="robots" content="${esc(o.seo.robots)}">
<link rel="canonical" href="${attrUrl(o.seo.canonical)}">
<meta name="theme-color" content="${esc(t?.bg ?? '#ffffff')}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(o.seo.title.split(' · ')[0])}">
<meta property="og:title" content="${esc(o.seo.title)}">
<meta property="og:description" content="${esc(o.seo.description)}">
<meta property="og:url" content="${attrUrl(o.seo.canonical)}">
${og}
<meta name="twitter:card" content="${o.seo.image ? 'summary_large_image' : 'summary'}">
<meta name="twitter:title" content="${esc(o.seo.title)}">
<meta name="twitter:description" content="${esc(o.seo.description)}">
<link rel="preconnect" href="https://rartqeehwlaonuwibrzf.supabase.co" crossorigin>
${wigFonts}
${/* The master ships a complete stylesheet of its own, exactly like the
     approved template does. The shared critical CSS is written for the default
     storefront and its element-level rules (#app p, #app h2, …) outrank the
     master's class-level ones, so on a wig document it silently resized the
     hero eyebrow, card category and marquee text. Wig documents get the master
     sheet only. */ ''}${wig ? '' : `<style>${CRITICAL_CSS}</style>`}
${wigStylesheet}
${wigTokens}
<script defer src="${CLIENT_SCRIPT}"></script>
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
${o.banner ?? ''}
<div id="app">${o.body}</div>
${o.demo ? demoBadge() : ''}
<div class="toast" id="toast" role="status" aria-live="polite" aria-atomic="true" data-toast hidden></div>
${
  o.templates
    ? `<template id="tpl-skeleton">${o.templates.skeleton}</template>
<template id="tpl-error">${o.templates.error}</template>`
    : ''
}
</body>
</html>`;
}

/* ── non-store pages ──────────────────────────────────────────────── */

const FALLBACK_THEME_ATTR =
  'style="--bg:#FBF9F4;--surface:#F2EEE6;--ink:#1E1B16;--ink-soft:#5C564C;--line:#E0DACE;--accent:#B98A44;--hero-bg:#F2EEE6;--radius:6px;--font-display:\'Anaxx Serif\',Georgia,serif;--font-body:\'Anaxx Sans\',system-ui,sans-serif;--section-y:clamp(44px,6vw,84px)"';

export interface IndexRow {
  slug: string;
  name: string;
  tagline: string | null;
  tier: string;
  products: number;
}

function shellPage(opts: {
  title: string;
  description: string;
  robots: string;
  inner: string;
  status: string;
  banner?: string;
  /** Store-context pages carry the fictional-demo label; the business index does not. */
  demo?: boolean;
}): string {
  return `<!doctype html>
<html lang="en" ${FALLBACK_THEME_ATTR}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(opts.title)}</title>
<meta name="description" content="${esc(opts.description)}">
<meta name="robots" content="${opts.robots}">
<meta name="theme-color" content="#FBF9F4">
<style>${CRITICAL_CSS}</style>
</head>
<body class="is-${opts.status}">
<a class="skip" href="#main">Skip to content</a>
${opts.banner ?? ''}
<main id="main">${opts.inner}</main>
${opts.demo ? demoBadge() : ''}
</body>
</html>`;
}

export function missingStorePage(slug: string | null, preview: boolean): string {
  const label = slug ? `No store at <code>${esc(slug)}</code>` : 'No store in this address';
  return shellPage({
    title: 'Store not found · Anaxx Commerce',
    description: 'This address does not point at a published Anaxx store.',
    robots: 'noindex, nofollow',
    status: 'missing',
    inner: `<section class="page"><div class="wrap page__inner">
      <p class="eyebrow">Storefront</p>
      <h1 class="page__title">${label}</h1>
      <p class="page__lede">Either the store was renamed, or the address is mistyped. Nothing is broken on your side.</p>
      <div class="page__actions">
        <a class="btn btn--solid" href="/">See the stores hosted here</a>
      </div>
      ${preview ? `<p class="page__meta">Preview request for <code>${esc(slug ?? '(none)')}</code> did not match a row in the database.</p>` : ''}
    </div></section>`,
  });
}

export function productNotFoundPage(storeName: string, storeHref: string, demo = false): string {
  return shellPage({
    title: `Piece not found · ${storeName}`,
    description: `That piece is not part of ${storeName}.`,
    robots: 'noindex, nofollow',
    status: 'missing',
    demo,
    inner: `<section class="page"><div class="wrap page__inner">
      <p class="eyebrow">${esc(storeName)}</p>
      <h1 class="page__title">That piece is not in this store</h1>
      <p class="page__lede">The link points at a product that does not belong to this storefront, or it was removed. The rest of the collection is one tap away.</p>
      <div class="page__actions">
        <a class="btn btn--solid" href="${attrUrl(storeHref)}">Back to ${esc(storeName)}</a>
      </div>
    </div></section>`,
  });
}

export function unavailableStorePage(name: string, status: string, demo = false): string {
  return shellPage({
    title: `${name} is not published · Anaxx Commerce`,
    description: `${name} is not accepting visitors yet.`,
    robots: 'noindex, nofollow',
    status: 'unavailable',
    demo,
    inner: `<section class="page"><div class="wrap page__inner">
      <p class="eyebrow">${esc(name)}</p>
      <h1 class="page__title">This store is ${esc(status)}</h1>
      <p class="page__lede">The storefront is set up but not open to the public. Its owner still has to publish it.</p>
      <p class="page__meta">Status: <code>${esc(status)}</code></p>
    </div></section>`,
  });
}

export function errorPage(message: string, storeSlug: string | null, demo = false): string {
  return shellPage({
    title: 'Storefront unavailable · Anaxx Commerce',
    description: 'The store could not be loaded.',
    robots: 'noindex, nofollow',
    status: 'error',
    demo,
    inner: `<section class="page"><div class="wrap page__inner">
      <p class="eyebrow">Storefront</p>
      <h1 class="page__title">The store did not load</h1>
      <p class="page__lede">${esc(message)}</p>
      <div class="page__actions">
        <button class="btn btn--solid" type="button" id="retry">Try again</button>
        ${storeSlug ? `<a class="btn btn--ghost" href="/s/${esc(storeSlug)}">Reload the store</a>` : ''}
      </div>
      ${storeSlug ? `<p class="page__meta">Store: <code>${esc(storeSlug)}</code></p>` : ''}
    </div></section>`,
  });
}

export function indexPage(rows: IndexRow[], opts: { preview: boolean; banner?: string }): string {
  const list = rows
    .map(
      (r) => `<li class="idx__row">
        <p class="idx__meta"><span class="tag">${esc(r.tier)}</span><span class="idx__tag">${r.products} ${r.products === 1 ? 'piece' : 'pieces'}</span></p>
        <a class="idx__name" href="${opts.preview ? `/?store=${esc(r.slug)}&amp;preview=1` : `/s/${esc(r.slug)}`}">${esc(r.name)}<span class="idx__slug">/s/${esc(r.slug)}</span></a>
        ${r.tagline ? `<p class="idx__tag">${esc(r.tagline)}</p>` : ''}
      </li>`
    )
    .join('');
  return shellPage({
    title: 'Anaxx storefront runtime · Phase 1 preview',
    description: 'One runtime, every store. These storefronts are rendered from the database by a single deployment.',
    robots: opts.preview ? 'noindex, nofollow' : 'noindex, follow',
    status: 'ok',
    banner: opts.banner,
    inner: `<section class="page page--wide"><div class="wrap page__inner">
      <p class="eyebrow">Anaxx Commerce</p>
      <h1 class="page__title">One runtime, every store</h1>
      <p class="page__lede">This deployment serves ${rows.length} ${
        rows.length === 1 ? 'store' : 'stores'
      } from the database: no per-store build, no per-store deploy. Open one to see it rendered with its own identity.</p>
      <ul class="idx">${list}</ul>
      <p class="page__meta">Resolution: subdomain <code>&lt;slug&gt;.${esc(
        BASE_DOMAINS[0]
      )}</code>, path <code>/s/&lt;slug&gt;</code>, or preview <code>?store=&lt;slug&gt;&amp;preview=1</code>.</p>
    </div></section>`,
  });
}

export function previewBanner(text: string): string {
  return `<div class="previewbar" role="status"><span class="previewbar__dot" aria-hidden="true"></span><span>Preview · ${text}</span></div>`;
}

export { waIcon };
