// Store-scoped chrome shared by every tenant template.
//
// Everything here is read off the store row at serve time, so an uploaded
// wordmark, its header position, a per-store favicon, the floating WhatsApp
// entry point, the NEW badges, the art-directed hero and cart hygiene all work
// per store without touching an approved template tree on disk. Nothing is
// keyed to one store slug, one template or one theme.

export type WordmarkPosition = 'left' | 'center' | 'right';

const IMAGE_URL =
  /^(?:https:\/\/|\/(?!\/))[^\s"'<>]+\.(?:png|jpe?g|webp|avif|svg|ico)(?:\?[^\s"'<>]*)?$/i;
const DATA_ICON = /^data:image\/(?:png|svg\+xml|vnd\.microsoft\.icon|x-icon|webp|jpeg)[;,]/i;

function themeOf(themeRaw: unknown): Record<string, unknown> {
  if (themeRaw && typeof themeRaw === 'object') return themeRaw as Record<string, unknown>;
  if (typeof themeRaw === 'string' && themeRaw.trim().startsWith('{')) {
    try {
      return JSON.parse(themeRaw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** The uploaded wordmark artwork, or '' when the store has none. */
export function wordmarkImageFor(themeRaw: unknown): string {
  const theme = themeOf(themeRaw);
  for (const key of ['wordmark_image_url', 'wordmark_url', 'logo_wordmark_url']) {
    const url = text(theme[key]);
    if (IMAGE_URL.test(url) || DATA_ICON.test(url)) return url;
  }
  return '';
}

/** Left by default; only the three documented options are honoured. */
export function wordmarkPositionFor(themeRaw: unknown): WordmarkPosition {
  const raw = text(themeOf(themeRaw).wordmark_position).toLowerCase();
  return raw === 'center' || raw === 'right' ? raw : 'left';
}

/** Responsive wordmark width in CSS pixels; height follows its natural ratio. */
export function wordmarkWidthFor(themeRaw: unknown, viewport: 'mobile' | 'desktop'): number {
  const theme = themeOf(themeRaw);
  const mobile = viewport === 'mobile';
  const key = mobile ? 'wordmark_width_mobile' : 'wordmark_width_desktop';
  const fallback = mobile ? 180 : 260;
  const min = mobile ? 100 : 120;
  const max = mobile ? 360 : 480;
  const value = Number(theme[key]);
  return Number.isFinite(value) && Math.floor(value) === value && value >= min && value <= max
    ? value
    : fallback;
}

/** A per-store browser icon, validated; '' means keep the template default. */
export function faviconUrlFor(themeRaw: unknown): string {
  const url = text(themeOf(themeRaw).favicon_url);
  if (!url) return '';
  if (DATA_ICON.test(url)) return url;
  if (!IMAGE_URL.test(url)) return '';
  const ext = /\.(png|jpe?g|webp|avif|svg|ico)(?:\?|$)/i.exec(url);
  return ext ? url : '';
}

/**
 * The cache-busting token for the favicon. A replaced icon must not keep being
 * served from the browser's per-origin icon cache, so the version is stored by
 * the admin when the file is uploaded and otherwise derived from the URL.
 */
export function faviconVersionFor(themeRaw: unknown): string {
  const theme = themeOf(themeRaw);
  const stored = text(theme.favicon_version).replace(/[^A-Za-z0-9._-]/g, '').slice(0, 24);
  if (stored) return stored;
  const url = faviconUrlFor(themeRaw);
  if (!url) return '';
  let hash = 0;
  for (let i = 0; i < url.length; i += 1) hash = (hash * 31 + url.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}

function withVersion(url: string, version: string): string {
  if (!version) return url;
  if (url.startsWith('data:')) return url;
  return `${url}${url.includes('?') ? '&' : '?'}v=${encodeURIComponent(version)}`;
}

function iconType(url: string): string {
  if (/\.svg(?:\?|$)/i.test(url)) return 'image/svg+xml';
  if (/\.ico(?:\?|$)/i.test(url)) return 'image/x-icon';
  if (/\.png(?:\?|$)/i.test(url)) return 'image/png';
  if (/\.webp(?:\?|$)/i.test(url)) return 'image/webp';
  return '';
}

/** The head tags that give this storefront its own browser icon. */
export function faviconTags(themeRaw: unknown, fallbackHref: string): string {
  const url = faviconUrlFor(themeRaw);
  const href = url ? withVersion(url, faviconVersionFor(themeRaw)) : fallbackHref;
  const type = url ? iconType(url) : iconType(fallbackHref);
  const typeAttr = type ? ` type="${type}"` : '';
  const tags = [
    `<link rel="icon" href="${href}"${typeAttr} />`,
    `<link rel="shortcut icon" href="${href}"${typeAttr} />`,
  ];
  if (url && !url.startsWith('data:')) tags.push(`<link rel="apple-touch-icon" href="${href}" />`);
  return tags.join('\n    ');
}

export function whatsappNumberFor(store: { whatsapp_number?: string | null }): string {
  const digits = text(store.whatsapp_number).replace(/[^\d]/g, '');
  return digits.length >= 8 ? digits : '';
}

export function whatsappHref(store: { whatsapp_number?: string | null }, message = ''): string {
  const number = whatsappNumberFor(store);
  if (!number) return '';
  const suffix = message.trim() ? `?text=${encodeURIComponent(message.trim())}` : '';
  return `https://wa.me/${number}${suffix}`;
}

const WA_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.05-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.6-.92-2.19-.24-.58-.48-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.49 0 1.47 1.07 2.9 1.22 3.1.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35z"/><path d="M12.04 2C6.6 2 2.18 6.42 2.18 11.86c0 1.74.45 3.38 1.31 4.85L2 22l5.43-1.42a9.83 9.83 0 0 0 4.61 1.17h.01c5.43 0 9.85-4.42 9.85-9.86 0-2.63-1.03-5.1-2.9-6.96A9.78 9.78 0 0 0 12.04 2zm0 17.94a8.2 8.2 0 0 1-4.17-1.14l-.3-.18-3.1.81.83-3.02-.2-.31a8.14 8.14 0 0 1-1.25-4.34c0-4.52 3.68-8.2 8.2-8.2 2.19 0 4.24.86 5.79 2.41a8.15 8.15 0 0 1 2.4 5.8c0 4.53-3.68 8.21-8.2 8.21z"/></svg>';

/** The one floating WhatsApp button every template gets; '' when no number. */
export function whatsappFloatFor(
  store: { whatsapp_number?: string | null },
  label = 'Chat with us'
): string {
  const href = whatsappHref(store);
  if (!href) return '';
  const safeLabel = label.replace(/[<>"]/g, '').trim() || 'Chat with us';
  return (
    `<a class="ax-wa" href="${href}" target="_blank" rel="noopener" ` +
    `aria-label="${safeLabel} on WhatsApp">${WA_ICON}` +
    `<span class="ax-wa__label">${safeLabel}</span></a>`
  );
}

/**
 * theme.text_overrides: { "default wording": "store wording" }. `{store}` stands
 * for the store name on both sides. Empty values keep the default, so a cleared
 * field can never leave a hole in the layout.
 */
export function textOverridesFor(themeRaw: unknown, storeName = ''): Record<string, string> {
  let raw = themeOf(themeRaw).text_overrides;
  if (typeof raw === 'string') raw = themeOf(raw);
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') return out;
  const fill = (v: string) => v.split('{store}').join(storeName).replace(/\s+/g, ' ').trim();
  for (const [key, value] of Object.entries(raw as Record<string, unknown>).slice(0, 800)) {
    const from = fill(key);
    const to = fill(text(value).slice(0, 2000));
    if (from && to && from !== to) out[from] = to;
  }
  return out;
}

export interface HeroCardSettings {
  hidden: boolean;
  hideLabel: boolean;
  hideTitle: boolean;
  hideText: boolean;
  buttonText: string;
  buttonHref: string;
}

/** A destination the card button may open. Anything else yields no button. */
export function heroCardHref(value: unknown, store: { slug: string; whatsapp_number?: string | null }): string {
  const raw = text(value);
  if (raw.toLowerCase() === 'whatsapp') return whatsappHref(store);
  if (/^https:\/\/[^\s"'<>]+$/i.test(raw) || /^#[A-Za-z][\w-]*$/.test(raw)) return raw;
  if (/^\/(?!\/)[^\s"'<>\\]*$/.test(raw)) return raw.startsWith('/s/') ? raw : `/s/${store.slug}${raw}`;
  return '';
}

export function heroCardFor(
  themeRaw: unknown,
  store: { slug: string; whatsapp_number?: string | null }
): HeroCardSettings | null {
  let raw = themeOf(themeRaw).hero_card;
  if (typeof raw === 'string') raw = themeOf(raw);
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  return {
    hidden: c.hidden === true,
    hideLabel: c.hide_label === true,
    hideTitle: c.hide_title === true,
    hideText: c.hide_text === true,
    buttonText: text(c.button_text).slice(0, 40),
    buttonHref: heroCardHref(c.button_url, store),
  };
}

/**
 * Header wordmark position as plain CSS, so it survives client-side navigation.
 * The navigation takes its own row, which is what guarantees no overlap.
 */
export function wordmarkPositionCss(themeRaw: unknown): string {
  const savedPosition = text(themeOf(themeRaw).wordmark_position);
  // Text-only wordmarks default to a centred, wrapping layout. Uploaded artwork
  // keeps the template placement unless the owner explicitly chooses a position.
  const position = savedPosition
    ? wordmarkPositionFor(themeRaw)
    : wordmarkImageFor(themeRaw) ? wordmarkPositionFor(themeRaw) : 'center';
  if (!savedPosition && wordmarkImageFor(themeRaw)) return '';
  const row = ':is(.header-inner,.site-header__inner)';
  const columns =
    position === 'center' ? 'minmax(0,1fr) auto minmax(0,1fr)' : position === 'right' ? 'auto minmax(0,1fr) auto auto' : 'auto auto minmax(0,1fr)';
  const brandCol = position === 'center' ? '2' : position === 'right' ? '4' : '2';
  const justify = position === 'center' ? 'center' : position === 'right' ? 'end' : 'start';
  return (
    `${row}{display:grid!important;grid-template-columns:${columns}!important;align-items:center;column-gap:10px;height:auto!important;min-height:64px}\n` +
    `${row}>:is(.hamburger,.site-header__menu){grid-column:1;grid-row:1;justify-self:start}\n` +
    `${row}>:is(#ax,.brand,.wordmark){grid-column:${brandCol};grid-row:1;justify-self:${justify}!important;min-width:0;max-width:${position === 'center' ? 'min(72vw,520px)' : '46vw'}!important;margin:0!important;position:static!important;transform:none!important}\n` +
    `${row}>:is(#ax,.brand,.wordmark) img{max-width:100%!important}\n` +
    `${row}>:is(.header-actions,.site-header__actions){grid-column:3;grid-row:1;justify-self:end;margin:0!important}\n` +
    `${row}>:is(.main-nav,.site-nav){grid-column:1/-1;grid-row:2;justify-self:${position === 'center' ? 'center' : 'start'};padding-bottom:6px}`
  );
}

function copyFor(themeRaw: unknown, key: string, fallback: string): string {
  const theme = themeOf(themeRaw);
  const direct = text(theme[`copy_${key}`]) || text(theme[key]);
  if (direct) return direct;
  const nested = theme.copy;
  if (nested && typeof nested === 'object') {
    const value = text((nested as Record<string, unknown>)[key]);
    if (value) return value;
  }
  return fallback;
}

type WordmarkFontPair = { display: string; support: string; google: string; weight: number; tracking: string };

/** Curated Google Fonts pairings are loaded explicitly so every device renders the same choice. */
function wordmarkFontPair(themeRaw: unknown): WordmarkFontPair | null {
  const preset = text(themeOf(themeRaw).wordmark_font_preset);
  const pairs: Record<string, WordmarkFontPair> = {
    editorial: { display: '"Cormorant Garamond",serif', support: '"DM Sans",sans-serif', google: 'Cormorant+Garamond:wght@500;600;700&family=DM+Sans:wght@400;500;600;700', weight: 600, tracking: '.015em' },
    'modern-luxury': { display: '"Playfair Display",serif', support: 'Manrope,sans-serif', google: 'Manrope:wght@400;500;600;700&family=Playfair+Display:wght@500;600;700', weight: 600, tracking: '.015em' },
    minimal: { display: 'Inter,sans-serif', support: 'Inter,sans-serif', google: 'Inter:wght@400;500;600;700', weight: 600, tracking: '-.01em' },
    boutique: { display: 'Lora,serif', support: '"Nunito Sans",sans-serif', google: 'Lora:wght@500;600;700&family=Nunito+Sans:wght@400;500;600;700', weight: 600, tracking: '.005em' },
    'bold-modern': { display: 'Sora,sans-serif', support: '"Roboto Condensed",sans-serif', google: 'Roboto+Condensed:wght@400;500;600;700&family=Sora:wght@500;600;700;800', weight: 700, tracking: '-.025em' },
    classic: { display: '"Libre Baskerville",serif', support: '"Source Sans 3",sans-serif', google: 'Libre+Baskerville:wght@400;700&family=Source+Sans+3:wght@400;500;600;700', weight: 700, tracking: '.005em' },
  };
  return pairs[preset] || null;
}

/** Typography for text-only wordmarks; empty selection leaves template typography untouched. */
export function wordmarkTypographyCss(themeRaw: unknown): string {
  const pair = wordmarkFontPair(themeRaw);
  if (!pair) return '';
  return (
    '.brand__wordmark:not(.ax-wm),.wordmark__text:not(.ax-wm){' +
    'display:block!important;width:min(100%,18ch);max-width:18ch;white-space:normal!important;' +
    'overflow:visible!important;overflow-wrap:normal!important;word-break:normal!important;' +
    'text-align:center!important;text-wrap:balance;line-height:1.08!important;min-height:0;' +
    'font-family:' + pair.display + '!important;font-weight:' + pair.weight + '!important;' +
    'letter-spacing:' + pair.tracking + '!important;margin-inline:auto!important}' +
    '.brand__tagline,.wordmark__tagline{font-family:' + pair.support + '!important;text-align:center!important}'
  );
}

/** Font files are fetched only for the selected pairing; Google Fonts are free to use. */
function wordmarkFontLinks(themeRaw: unknown): string {
  const pair = wordmarkFontPair(themeRaw);
  if (!pair) return '';
  const href = 'https://fonts.googleapis.com/css2?family=' + pair.google + '&display=swap';
  return '<link rel="preconnect" href="https://fonts.googleapis.com">' +
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
    '<link rel="stylesheet" href="' + href + '">';
}

/**
 * The additive stylesheet every tenant gets: uploaded wordmark, the floating
 * WhatsApp button, NEW badges, and a single-line mobile trust row.
 */
export function chromeCss(
  themeRaw: unknown,
  opts: { trustedMobileRow?: boolean; hasWhatsApp?: boolean; whatsappFloat?: boolean } = {}
): string {
  const rules: string[] = [];
  rules.push(wordmarkTypographyCss(themeRaw));
  rules.push(wordmarkPositionCss(themeRaw));

  // Uploaded wordmark replaces the sample word: the text stays in the DOM for
  // screen readers and search, the artwork paints over it at its own ratio.
  const wmPos = wordmarkPositionFor(themeRaw);
  const bgPos = wmPos === 'center' ? 'center center' : wmPos === 'right' ? 'right center' : 'left center';
  rules.push(
    '/* uploaded wordmark: artwork in place of the sample word */\n' +
      '.brand__wordmark.ax-wm,.ax-wm{font-size:0!important;line-height:0!important;color:transparent!important;' +
      `display:inline-block!important;text-indent:-9999px;overflow:hidden;background-position:${bgPos};` +
      'background-repeat:no-repeat;background-size:contain;vertical-align:middle;flex:none}'
  );

  // One floating entry point per storefront. Only the templates' own floating
  // button is removed; order, product and checkout links must stay usable.
  //
  // A template that already carries its own WhatsApp control in its page
  // furniture (the wig growth bottom nav dock) asks for whatsappFloat: false:
  // then no floating bubble is injected at all, both the runtime's .ax-wa and
  // the template's own .wa-float stay off, and the dock remains the single
  // entry point. Everything else, including the dock, is untouched.
  const floatOff = opts.whatsappFloat === false;
  rules.push(
    (opts.hasWhatsApp === false ? 'a[href*="wa.me"]{display:none!important}\n' : '') +
      '.wa-float{display:none!important}\n' +
      (floatOff
        ? '.ax-wa{display:none!important}'
        : '.ax-wa{position:fixed;inset-inline-end:20px;bottom:calc(20px + env(safe-area-inset-bottom,0px));' +
          'z-index:80;display:inline-flex;align-items:center;gap:.55rem;padding:.72rem 1rem;border-radius:999px;' +
          'background:#25d366;color:#fff;text-decoration:none;box-shadow:0 12px 30px rgba(9,26,18,.26);' +
          'font:600 .95rem/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;' +
          'transition:transform .18s ease,box-shadow .18s ease}\n' +
          '.ax-wa:hover{transform:translateY(-2px);box-shadow:0 16px 34px rgba(9,26,18,.3)}\n' +
          '.ax-wa:focus-visible{outline:2px solid #0b1f16;outline-offset:3px}\n' +
          '.ax-wa svg{width:22px;height:22px;flex:none;fill:currentColor}\n' +
          '.ax-wa__label{white-space:nowrap}\n' +
          '@media (max-width:899px){.ax-wa{inset-inline-end:14px;' +
          'bottom:calc(84px + env(safe-area-inset-bottom,0px));padding:.62rem;gap:0;' +
          'box-shadow:0 10px 24px rgba(9,26,18,.3)}.ax-wa__label{display:none}}\n' +
          '[data-ax-inner="1"] .ax-wa{bottom:calc(20px + env(safe-area-inset-bottom,0px))}')
  );

  // Automatic NEW badge: server-computed 72h window, painted into the card.
  rules.push(
    '[data-ax-card]{position:relative}\n' +
      '.ax-new{position:absolute;top:10px;left:10px;z-index:4;background:#0f3d2e;color:#fff;' +
      'font:700 .58rem/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:.16em;' +
      'padding:.34rem .48rem .32rem;border-radius:999px;box-shadow:0 6px 16px rgba(0,0,0,.22);' +
      'pointer-events:none;text-transform:uppercase}'
  );

  rules.push(
    '.ax-card-btn{display:inline-block;margin-top:.7rem;padding:.55rem .9rem;border-radius:6px;background:#14211c;color:#fff;font:600 .72rem/1.2 system-ui,sans-serif;letter-spacing:.06em;text-decoration:none;text-transform:uppercase;pointer-events:auto}'
  );
  const position = wordmarkPositionCss(themeRaw);
  if (position) rules.push(position);

  if (opts.trustedMobileRow !== false) {
    rules.push(
      '/* trust row: one horizontal line on phones, icon over a fully readable label */\n' +
        '@media (max-width:899px){\n' +
        '.trust-bar__list,.hero-trust ul{display:flex!important;flex-wrap:nowrap!important;gap:.25rem!important;' +
        'align-items:flex-start!important;justify-content:space-between!important;width:100%!important}\n' +
        '.hero-trust ul[aria-hidden="true"]{display:none!important}\n' +
        '.hero-trust .marquee__track{width:100%!important;transform:none!important;animation:none!important}\n' +
        '.trust-bar__item,.hero-trust li{flex:1 1 0!important;min-width:0!important;display:flex!important;' +
        'flex-direction:column!important;align-items:center!important;justify-content:flex-start!important;' +
        'gap:.35rem!important;padding:.45rem .1rem!important;text-align:center!important;border:0!important;' +
        'white-space:normal!important;font-size:.68rem!important;line-height:1.2!important}\n' +
        '.trust-bar__icon{width:32px!important;height:32px!important;flex:none!important}\n' +
        '.trust-bar__item svg,.hero-trust li svg{width:18px!important;height:18px!important;flex:none!important}\n' +
        '.trust-bar__body{min-width:0!important}\n' +
        '.trust-bar__text{display:none!important}\n' +
        '.trust-bar__title{font-size:.68rem!important;line-height:1.2!important;margin:0!important}\n' +
        '}'
    );
  }

  return `\n<style data-ax-chrome>${rules.join('\n')}</style>\n`;
}

export interface ChromeScriptOptions {
  /** Absolute URL that answers { products: [{ id, slug, created_at, is_new }] }. */
  newnessUrl?: string;
  /** Absolute URL of the store's own product JSON, used to validate a cart. */
  /** Where the wide hero is allowed to swap; empty disables the responsive swap. */
  wideHero?: boolean;
}

/** The client half: wordmark artwork, header position, hero swap, NEW badges, cart hygiene. */
export function chromeScript(
  store: { id?: string; slug: string; name?: string; theme?: unknown; whatsapp_number?: string | null },
  opts: ChromeScriptOptions = {}
): string {
  const theme = themeOf(store.theme);
  const config = {
    slug: store.slug,
    wordmark: wordmarkImageFor(theme),
    wordmarkWidthMobile: wordmarkWidthFor(theme, 'mobile'),
    wordmarkWidthDesktop: wordmarkWidthFor(theme, 'desktop'),
    text: textOverridesFor(theme, text(store.name)),
    hasText: Object.keys(textOverridesFor(theme, text(store.name))).length > 0,
    card: heroCardFor(theme, store),
    heroMain: text(theme.hero_image_url),
    heroDesktop: text(theme.hero_desktop_image_url),
    heroMobile: text(theme.hero_mobile_image_url),
    newness: opts.newnessUrl || '',
    staleKeys: store.id
      ? ['cart', 'cart_v1', 'cart_items', 'bag', 'anaxx_cart', 'anaxx-cart', 'anaxx_cart_v1',
         `${store.slug}_cart_v1`, `${store.slug}.cart.v1`, `hair-growth:${store.slug}:cart:v2`]
      : [],
    wideHero: opts.wideHero !== false,
  };
  const json = JSON.stringify(config).replace(/</g, '\\u003c');
  const script = `(function(){
var CFG=${json};
var d=document;
var freshSlug={},freshName={};
function one(sel){return d.querySelector(sel)}
function all(sel){return d.querySelectorAll(sel)}
function paintWordmark(){
  if(!CFG.wordmark)return;
  var el=one('.brand__wordmark')||one('.site-header .wordmark__text')||one('.brand');
  if(!el||el.tagName==='IMG'||el.querySelector('img')||el.getAttribute('data-ax-wm-sized'))return;
  el.setAttribute('data-ax-wm-sized','0');
  var probe=new Image();
  probe.onload=function(){
    if(!probe.naturalWidth||!probe.naturalHeight){el.removeAttribute('data-ax-wm-sized');return}
    var mobile=window.innerWidth<768;
    var w=mobile?CFG.wordmarkWidthMobile:CFG.wordmarkWidthDesktop;
    var h=Math.round(w*(probe.naturalHeight/probe.naturalWidth));
    var safeMax=Math.max(1,Math.round(window.innerWidth*0.92));
    if(w>safeMax){w=safeMax;h=Math.round(w*(probe.naturalHeight/probe.naturalWidth))}
    el.classList.add('ax-wm');
    el.style.backgroundImage='url("'+CFG.wordmark+'")';
    el.style.width=w+'px';el.style.height=h+'px';
    el.setAttribute('data-ax-wm-sized','1');
  };
  probe.onerror=function(){el.removeAttribute('data-ax-wm-sized')};
  probe.src=CFG.wordmark;
}
function paintHero(){
  if(!CFG.wideHero)return;
  if(!CFG.heroDesktop&&!CFG.heroMobile&&!CFG.heroMain)return;
  var wide=window.matchMedia('(min-width:900px)').matches;
  // Never cross-fallback desktop onto mobile or mobile onto desktop: each
  // viewport falls back only to the shared main hero (or keeps the current img).
  var src=wide?(CFG.heroDesktop||CFG.heroMain):(CFG.heroMobile||CFG.heroMain);
  if(!src)return;
  var imgs=all('.hero__media-img,.hero__image img,.hero-media img,.hero__media>img');
  for(var i=0;i<imgs.length;i++){
    var img=imgs[i];
    if(img.getAttribute('data-ax-hero')===src)continue;
    img.setAttribute('data-ax-hero',src);
    if(img.hasAttribute('srcset'))img.removeAttribute('srcset');
    img.setAttribute('src',src);
  }
}
function badges(){
  if(!CFG.newness)return;
  fetch(CFG.newness,{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(data){
    if(!data||!Array.isArray(data.products))return;
    data.products.forEach(function(p){
      if(!p||!p.is_new)return;
      if(p.slug)freshSlug[String(p.slug)]=1;
      if(p.name)freshName[String(p.name).trim().toLowerCase()]=1;
    });
    markNew();
  }).catch(function(){});
}
function markNew(){
  var hits=[];
  var links=all('a[href*="/product/"]');
  for(var i=0;i<links.length;i++){
    var slug=(links[i].getAttribute('href')||'').split('/product/')[1];
    if(slug&&freshSlug[slug.split(/[?#]/)[0].replace(/\\/+$/,'')])hits.push(links[i]);
  }
  var titles=all('main h2,main h3,main h4,main [class*="name"],main [class*="title"]');
  for(var j=0;j<titles.length;j++){
    if(freshName[(titles[j].textContent||'').trim().toLowerCase()])hits.push(titles[j]);
  }
  for(var k=0;k<hits.length;k++){
    var host=hits[k],depth=0;
    while(host&&depth<5&&!host.querySelector('img')){host=host.parentElement;depth++}
    if(!host||host.tagName==='MAIN'||host.tagName==='BODY')continue;
    if(host.querySelectorAll('img').length>6||host.querySelector('.ax-new,.badge--new'))continue;
    if(getComputedStyle(host).position==='static')host.setAttribute('data-ax-card','1');
    var pill=d.createElement('span');
    pill.className='ax-new';
    pill.setAttribute('data-ax-skip','1');
    pill.textContent='NEW';
    host.appendChild(pill);
  }
}
/* Store-edited wording: exact default text -> the store's own words. */
function applyText(){
  if(!CFG.hasText||!d.body)return;
  var walker=d.createTreeWalker(d.body,NodeFilter.SHOW_TEXT,null),node;
  while((node=walker.nextNode())){
    var parent=node.parentElement;
    if(!parent||/^(SCRIPT|STYLE|TEXTAREA)$/.test(parent.tagName)||parent.hasAttribute('data-ax-skip'))continue;
    var raw=node.nodeValue||'',key=raw.replace(/\\s+/g,' ').trim();
    if(!key||node.__axText===raw)continue;
    if(!Object.prototype.hasOwnProperty.call(CFG.text,key))continue;
    var next=(/^\\s/.test(raw)?' ':'')+CFG.text[key]+(/\\s$/.test(raw)?' ':'');
    node.__axText=next;
    node.nodeValue=next;
  }
  var attrs=['placeholder','aria-label','alt'];
  var els=d.body.querySelectorAll('[placeholder],[aria-label],img[alt]');
  for(var i=0;i<els.length;i++){
    for(var a=0;a<attrs.length;a++){
      var v=els[i].getAttribute(attrs[a]);
      if(v&&Object.prototype.hasOwnProperty.call(CFG.text,v.trim())&&CFG.text[v.trim()]!==v)els[i].setAttribute(attrs[a],CFG.text[v.trim()]);
    }
  }
}
/* The content card over the hero: per-element visibility and its own button. */
function heroCard(){
  var c=CFG.card;
  if(!c)return;
  var el=one('.hero__floating');
  if(!el)return;
  var hide=function(sel,on){var n=el.querySelector(sel);if(n&&on)n.style.display='none'};
  if(c.hidden){el.style.display='none';return}
  hide('.hero__floating-label',c.hideLabel);
  hide('.hero__floating-title',c.hideTitle);
  hide('.hero__floating-text',c.hideText);
  if(c.buttonText&&c.buttonHref&&!el.querySelector('.ax-card-btn')){
    var a=d.createElement('a');
    a.className='ax-card-btn';
    a.setAttribute('data-ax-skip','1');
    a.textContent=c.buttonText;
    a.href=c.buttonHref;
    if(/^https:/.test(c.buttonHref)){a.target='_blank';a.rel='noopener'}
    el.appendChild(a);
  }
}
/* Trust icons follow the wording next to them, including edited wording. */
var TRUST_ICONS={
  truck:'<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17" r="1.8"/><circle cx="17" cy="17" r="1.8"/>',
  chat:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  shield:'<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
  sparkle:'<path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800z"/><path d="M18.500 16v4M16.500 18h4"/>'
};
function trustIcons(){
  var items=all('.trust-bar__item');
  for(var i=0;i<items.length;i++){
    var title=items[i].querySelector('.trust-bar__title'),box=items[i].querySelector('.trust-bar__icon');
    if(!title||!box)continue;
    var t=(title.textContent||'').toLowerCase();
    var name=/deliver|shipping|dispatch/.test(t)?'truck':/support|order|whatsapp|chat|help/.test(t)?'chat':
      /authentic|secure|genuine|quality|guarantee|checked/.test(t)?'shield':'sparkle';
    if(box.getAttribute('data-ax-icon')===name)continue;
    box.setAttribute('data-ax-icon',name);
    box.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+TRUST_ICONS[name]+'</svg>';
  }
}
/* Carts are keyed by the store's database id. The old slug-keyed bags are what
   let a deleted store's contents reappear under a reused address, so drop them. */
function cart(){
  for(var i=0;i<CFG.staleKeys.length;i++){try{localStorage.removeItem(CFG.staleKeys[i])}catch(e){}}
}
/* A store that has written no benefits shows no row of bare icons. */
function emptyTrust(){
  var items=all('.trust-bar__item');
  for(var i=0;i<items.length;i++){
    var empty=!(items[i].textContent||'').trim();
    items[i].style.display=empty?'none':'';
    var bar=items[i].closest('.trust-bar');
    if(bar)bar.style.display=Array.prototype.some.call(all('.trust-bar__item'),function(x){return(x.textContent||'').trim()})?'':'none';
  }
}
function remount(){try{emptyTrust();paintWordmark();paintHero();heroCard();trustIcons();markNew()}catch(e){}}
var queued=false;
function onMutate(){
  try{applyText()}catch(e){}
  if(queued)return;queued=true;
  requestAnimationFrame(function(){queued=false;remount()});
}
function boot(){
  badges();cart();onMutate();
  if(window.MutationObserver)new MutationObserver(onMutate).observe(d.body,{childList:true,subtree:true,characterData:true});
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',boot);else boot();
addEventListener('resize',function(){paintHero()},{passive:true});
})();`;
  return `<script data-ax-chrome>${script}</script>`;
}

/** Everything a template page needs in <head>: favicon, wordmark and chrome CSS. */
export function storeChromeHead(
  store: { id?: string; slug: string; name?: string; theme?: unknown; whatsapp_number?: string | null },
  fallbackFavicon: string,
  opts: { trustedMobileRow?: boolean; whatsappFloat?: boolean } = {}
): string {
  return (
    faviconTags(store.theme, fallbackFavicon) +
    '\n    ' +
    wordmarkFontLinks(store.theme) +
    '\n    ' +
    chromeCss(store.theme, { ...opts, hasWhatsApp: !!whatsappNumberFor(store) }).trim()
  );
}

/** Everything a template page needs before </body>: the floating button and the client harness. */
export function storeChromeBody(
  store: { id?: string; slug: string; name?: string; theme?: unknown; whatsapp_number?: string | null },
  newnessUrl: string,
  opts: { wideHero?: boolean; whatsappLabel?: string; whatsappFloat?: boolean } = {}
): string {
  const label = opts.whatsappLabel || copyFor(store.theme, 'whatsapp_cta', 'Chat with us');
  const button = opts.whatsappFloat === false ? '' : whatsappFloatFor(store, label);
  const script = chromeScript(store, {
    newnessUrl,
    wideHero: opts.wideHero,
  });
  return `${button ? `\n    ${button}` : ''}\n    ${script}\n  `;
}

/** Inject the head block and the pre-</body> block into a served HTML shell. */
export function applyStoreChrome(
  html: string,
  store: { id?: string; slug: string; name?: string; theme?: unknown; whatsapp_number?: string | null },
  fallbackFavicon: string,
  newnessUrl: string,
  opts: {
    trustedMobileRow?: boolean;
    wideHero?: boolean;
    whatsappLabel?: string;
    whatsappFloat?: boolean;
  } = {}
): string {
  let out = html;
  if (faviconUrlFor(store.theme)) {
    out = out.replace(/<link\b[^>]*\brel\s*=\s*["'](?:shortcut\s+)?(?:icon|apple-touch-icon)["'][^>]*>\s*/gi, '');
  }
  const head = storeChromeHead(store, fallbackFavicon, opts);
  if (/<\/head>/i.test(out)) out = out.replace(/<\/head>/i, `    ${head}\n  </head>`);
  const body = storeChromeBody(store, newnessUrl, opts);
  if (/<\/body>/i.test(out)) out = out.replace(/<\/body>/i, `${body}</body>`);
  else out += body;
  return out;
}

/** The 72h NEW window, with a single clock for admin, runtime and client. */
export const NEW_WINDOW_HOURS = 72;

export function isNewWithin(createdAt: unknown, now = Date.now()): boolean {
  const raw = text(createdAt);
  if (!raw) return false;
  const at = Date.parse(raw);
  if (!Number.isFinite(at)) return false;
  const age = now - at;
  // A clock skew forwards must not hide a fresh product, but a timestamp in the
  // future is still new; anything older than the window is not.
  if (age < 0) return true;
  return age < NEW_WINDOW_HOURS * 3600 * 1000;
}

/** Newness rows the client harness reads: id + slug + explicit is_new flag. */
export function newnessRows(
  products: Array<{ id?: string; slug?: string | null; name?: string | null; created_at?: string | null }>,
  now = Date.now()
): Array<{ id: string; slug: string; name: string; created_at: string | null; is_new: boolean }> {
  return products.map((p) => ({
    id: String(p.id || ''),
    slug: String(p.slug || ''),
    name: String(p.name || ''),
    created_at: p.created_at || null,
    // Date only: the old manual is_new flag never expired.
    is_new: isNewWithin(p.created_at, now),
  }));
}
