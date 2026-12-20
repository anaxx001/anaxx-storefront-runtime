import type { Store } from '../lib/types';
import { isImageRef, readThemeObject } from '../lib/view-model';

function themeOf(store: Store): Record<string, unknown> {
  return readThemeObject(store.theme);
}

function digits(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\D/g, '') : '';
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function escapeCssString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/</g, '\\3C ').replace(/>/g, '\\3E ').replace(/[\n\r]/g, '');
}

/** Per-store header, responsive hero, and floating contact styling. */
export function storeChromeCss(store: Store): string {
  const theme = themeOf(store);
  const wordmark = isImageRef(theme.wordmark_image_url) ? theme.wordmark_image_url.trim() : '';
  const desktopHero = isImageRef(theme.hero_desktop_image_url) ? theme.hero_desktop_image_url.trim() : '';
  const mobileHero = isImageRef(theme.hero_mobile_image_url) ? theme.hero_mobile_image_url.trim() : '';
  const rules: string[] = [];

  if (wordmark) {
    rules.push(`
body[data-anaxx-wordmark-image="true"] .brand__wordmark,
body[data-anaxx-wordmark-image="true"] .wordmark__text {
  display:inline-block!important;
  width:clamp(88px,18vw,190px)!important;
  height:42px!important;
  max-width:100%!important;
  overflow:hidden!important;
  color:transparent!important;
  font-size:0!important;
  line-height:0!important;
  background-image:var(--anaxx-wordmark-image)!important;
  background-position:center!important;
  background-repeat:no-repeat!important;
  background-size:contain!important;
}
body[data-anaxx-wordmark-image="true"] .brand__tag,
body[data-anaxx-wordmark-image="true"] .wordmark__accent,
body[data-anaxx-wordmark-image="true"] .wordmark__rule { display:none!important; }
body[data-anaxx-wordmark-image="true"] .wordmark__image {
  display:block!important;max-width:min(240px,48vw)!important;max-height:64px!important;
  width:auto!important;height:auto!important;object-fit:contain!important;
}
`);
  }

  const position = ['left', 'center', 'right'].includes(String(theme.wordmark_position || '').toLowerCase())
    ? String(theme.wordmark_position).toLowerCase()
    : 'left';
  if (position === 'center') {
    rules.push(`
body[data-anaxx-wordmark-position="center"] .header-inner,
body[data-anaxx-wordmark-position="center"] .site-header__inner {
  display:grid!important;
  grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)!important;
  align-items:center!important;
}
body[data-anaxx-wordmark-position="center"] .header-inner > .brand,
body[data-anaxx-wordmark-position="center"] .site-header__inner > .wordmark {
  grid-column:2!important;grid-row:1!important;justify-self:center!important;
  min-width:0!important;max-width:34%!important;margin:0!important;
}
body[data-anaxx-wordmark-position="center"] .header-inner > .main-nav,
body[data-anaxx-wordmark-position="center"] .header-inner > .hamburger,
body[data-anaxx-wordmark-position="center"] .header-inner > .menu-toggle,
body[data-anaxx-wordmark-position="center"] .site-header__inner > .site-header__menu,
body[data-anaxx-wordmark-position="center"] .site-header__inner > .site-nav {
  grid-column:1!important;grid-row:1!important;justify-self:start!important;min-width:0!important;
}
body[data-anaxx-wordmark-position="center"] .header-inner > .header-actions,
body[data-anaxx-wordmark-position="center"] .site-header__inner > .site-header__actions {
  grid-column:3!important;grid-row:1!important;justify-self:end!important;margin-left:0!important;
}
`);
  } else if (position === 'right') {
    rules.push(`
body[data-anaxx-wordmark-position="right"] .header-inner,
body[data-anaxx-wordmark-position="right"] .site-header__inner {display:flex!important;align-items:center!important;}
body[data-anaxx-wordmark-position="right"] .header-inner > .hamburger,
body[data-anaxx-wordmark-position="right"] .header-inner > .menu-toggle,
body[data-anaxx-wordmark-position="right"] .site-header__inner > .site-header__menu {order:0!important;}
body[data-anaxx-wordmark-position="right"] .header-inner > .main-nav,
body[data-anaxx-wordmark-position="right"] .site-header__inner > .site-nav {order:1!important;}
body[data-anaxx-wordmark-position="right"] .header-inner > .header-actions,
body[data-anaxx-wordmark-position="right"] .site-header__inner > .site-header__actions {order:2!important;margin-left:auto!important;}
body[data-anaxx-wordmark-position="right"] .header-inner > .brand,
body[data-anaxx-wordmark-position="right"] .site-header__inner > .wordmark {order:3!important;margin-left:12px!important;max-width:40%!important;}
`);
  }

  if (desktopHero) {
    rules.push(`@media(min-width:900px){.hero__media-img{content:url("${escapeCssString(desktopHero)}")!important;}}`);
  }
  if (mobileHero) {
    rules.push(`@media(max-width:899px){.hero__media-img{content:url("${escapeCssString(mobileHero)}")!important;}}`);
  }

  rules.push(`
.anaxx-store-whatsapp {
  position:fixed;right:22px;bottom:22px;z-index:10000;
  display:inline-flex;align-items:center;justify-content:center;gap:9px;
  min-height:52px;padding:0 18px;border-radius:999px;
  background:#168b55;color:#fff;text-decoration:none;
  font:600 14px/1.1 system-ui,sans-serif;letter-spacing:.01em;
  box-shadow:0 8px 24px rgba(0,0,0,.2);
}
.anaxx-store-whatsapp svg{width:21px;height:21px;flex:none}
.anaxx-store-whatsapp:focus-visible{outline:3px solid currentColor;outline-offset:3px}
@media(max-width:760px){
  .anaxx-store-whatsapp{right:14px;bottom:calc(18px + env(safe-area-inset-bottom));min-height:48px;padding:0 15px}
}
`);

  return rules.join('\n');
}

/** Inject store-specific favicon, wordmark positioning and WhatsApp contact. */
export function decorateStoreHtml(html: string, store: Store, includeWhatsApp = true): string {
  const theme = themeOf(store);
  const wordmark = isImageRef(theme.wordmark_image_url) ? theme.wordmark_image_url.trim() : '';
  const rawPosition = String(theme.wordmark_position || 'left').toLowerCase();
  const position = ['left', 'center', 'right'].includes(rawPosition) ? rawPosition : 'left';
  const bodyAttrs = ` data-anaxx-wordmark-position="${position}"${wordmark ? ' data-anaxx-wordmark-image="true"' : ''}`;
  let out = html.replace(/<body\b([^>]*)>/i, (_m, attrs) => `<body${attrs}${bodyAttrs}>`);

  if (wordmark) {
    const style = `<style id="anaxx-store-brand-vars">:root{--anaxx-wordmark-image:url("${escapeCssString(wordmark)}")}</style>`;
    out = out.replace(/<\/head>/i, `${style}</head>`);
  }

  const favicon = isImageRef(theme.favicon_url) ? theme.favicon_url.trim() : '';
  if (favicon) {
    const type = /\.svg(?:[?#]|$)/i.test(favicon) ? 'image/svg+xml' : 'image/png';
    const bust = `${favicon}${favicon.includes('?') ? '&' : '?'}anaxx=${encodeURIComponent(store.id)}`;
    const tag = `<link rel="icon" type="${type}" href="${escapeAttr(bust)}">`;
    if (/<link\b[^>]*rel=["'](?:shortcut )?icon["'][^>]*>/i.test(out)) {
      out = out.replace(/<link\b[^>]*rel=["'](?:shortcut )?icon["'][^>]*>/i, tag);
    } else {
      out = out.replace(/<\/head>/i, `${tag}</head>`);
    }
  }

  const number = digits(store.whatsapp_number);
  if (includeWhatsApp && number.length >= 10 && number.length <= 15 && !out.includes('class="anaxx-store-whatsapp"')) {
    const name = escapeAttr(store.name || 'this store');
    const widget = `<a class="anaxx-store-whatsapp" href="https://wa.me/${number}" target="_blank" rel="noopener noreferrer" aria-label="Chat with ${name} on WhatsApp" title="Chat on WhatsApp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.5a8.5 8.5 0 0 1-12.4 7.6L3 20.5l1.5-4.8A8.5 8.5 0 1 1 20.5 11.5Z"/><path d="M8.7 8.2c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.7 1.7c.1.2.1.4-.1.6l-.5.6c-.2.2-.2.4-.1.6.5.9 1.3 1.7 2.2 2.2.2.1.4.1.6-.1l.7-.8c.2-.2.4-.2.6-.1l1.7.8c.2.1.3.3.3.5 0 .4-.2 1.1-.7 1.5-.5.5-1.1.7-1.8.6-1-.1-2.2-.6-3.5-1.7-1.4-1.2-2.3-2.7-2.5-3.6-.2-.9 0-1.7.5-2.3Z"/></svg><span>WhatsApp</span></a>`;
    out = out.replace(/<\/body>/i, `${widget}</body>`);
  }
  return out;
}
