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

/**
 * The additive stylesheet every tenant gets: uploaded wordmark, the floating
 * WhatsApp button, NEW badges, and a single-line mobile trust row.
 */
export function chromeCss(themeRaw: unknown, opts: { trustedMobileRow?: boolean } = {}): string {
  const rules: string[] = [];

  // Uploaded wordmark replaces the sample word: the text stays in the DOM for
  // screen readers and search, the artwork paints over it at its own ratio.
  rules.push(
    '/* uploaded wordmark: artwork in place of the sample word */\n' +
      '.brand__wordmark.ax-wm,.ax-wm{font-size:0!important;line-height:0!important;color:transparent!important;' +
      'display:inline-block!important;text-indent:-9999px;overflow:hidden;background-position:left center;' +
      'background-repeat:no-repeat;background-size:contain;vertical-align:middle;flex:none}'
  );

  // One floating entry point per storefront, replacing every native trigger so
  // the placement and behaviour cannot drift between templates.
  rules.push(
    'a[href*="wa.me"]:not(.ax-wa),a[href*="api.whatsapp.com"]:not(.ax-wa),' +
      'a[href*="whatsapp.com/send"]:not(.ax-wa){display:none!important}\n' +
      '.ax-wa{position:fixed;inset-inline-end:20px;bottom:calc(20px + env(safe-area-inset-bottom,0px));' +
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
      '[data-ax-inner="1"] .ax-wa{bottom:calc(20px + env(safe-area-inset-bottom,0px))}'
  );

  // Automatic NEW badge: server-computed 72h window, painted into the card.
  rules.push(
    '[data-ax-card]{position:relative}\n' +
      '.ax-new{position:absolute;top:10px;left:10px;z-index:4;background:#0f3d2e;color:#fff;' +
      'font:700 .58rem/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:.16em;' +
      'padding:.34rem .48rem .32rem;border-radius:999px;box-shadow:0 6px 16px rgba(0,0,0,.22);' +
      'pointer-events:none;text-transform:uppercase}'
  );

  if (opts.trustedMobileRow !== false) {
    rules.push(
      '/* trust row: one horizontal line on phones, never a wrapped stack */\n' +
        '@media (max-width:899px){\n' +
        '.trust-bar__list{display:flex!important;flex-wrap:nowrap!important;gap:.3rem!important;' +
        'align-items:center!important;justify-content:space-between!important;overflow:hidden}\n' +
        '.trust-bar__item{flex:1 1 0!important;min-width:0!important;display:flex!important;' +
        'align-items:center!important;justify-content:center!important;gap:.32rem!important;' +
        'padding:.1rem 0!important;text-align:left}\n' +
        '.trust-bar__icon,.trust-bar__item svg{width:16px!important;height:16px!important;flex:none!important}\n' +
        '.trust-bar__body{min-width:0!important}\n' +
        '.trust-bar__text{display:none!important}\n' +
        '.trust-bar__title{font-size:.62rem!important;line-height:1.15!important;margin:0!important;' +
        'white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}\n' +
        '}'
    );
  }

  return `\n<style data-ax-chrome>${rules.join('\n')}</style>\n`;
}

export interface ChromeScriptOptions {
  /** Absolute URL that answers { products: [{ id, slug, created_at, is_new }] }. */
  newnessUrl?: string;
  /** Absolute URL of the store's own product JSON, used to validate a cart. */
  cartKey?: string;
  /** Where the wide hero is allowed to swap; empty disables the responsive swap. */
  wideHero?: boolean;
}

/** The client half: wordmark artwork, header position, hero swap, NEW badges, cart hygiene. */
export function chromeScript(
  store: { slug: string; theme?: unknown; whatsapp_number?: string | null },
  opts: ChromeScriptOptions = {}
): string {
  const theme = themeOf(store.theme);
  const config = {
    slug: store.slug,
    wordmark: wordmarkImageFor(theme),
    wordmarkPosition: wordmarkPositionFor(theme),
    heroDesktop: text(theme.hero_desktop_image_url),
    heroMobile: text(theme.hero_mobile_image_url),
    newness: opts.newnessUrl || '',
    cartKey: opts.cartKey || `${store.slug}_cart_v1`,
    wideHero: opts.wideHero !== false,
  };
  const json = JSON.stringify(config).replace(/</g, '\\u003c');
  const script = `(function(){
var CFG=${json};
var d=document;
function one(sel){return d.querySelector(sel)}
function all(sel){return d.querySelectorAll(sel)}
function paintWordmark(){
  if(!CFG.wordmark)return;
  var el=one('.brand__wordmark')||one('.brand');
  if(!el)return;
  el.classList.add('ax-wm');
  el.style.backgroundImage='url("'+CFG.wordmark+'")';
  if(el.getAttribute('data-ax-wm-sized')==='1')return;
  var probe=new Image();
  probe.onload=function(){
    var mobile=window.innerWidth<768;
    var h=mobile?24:30;
    var w=Math.round(h*(probe.naturalWidth/probe.naturalHeight));
    var cap=Math.round(window.innerWidth*(mobile?0.44:0.3));
    if(w>cap){w=cap;h=Math.round(w*(probe.naturalHeight/probe.naturalWidth))}
    el.style.width=w+'px';el.style.height=h+'px';
    el.setAttribute('data-ax-wm-sized','1');
  };
  probe.onerror=function(){el.classList.remove('ax-wm')};
  probe.src=CFG.wordmark;
}
function placeWordmark(){
  var brand=one('.brand');
  if(!brand)return;
  var pos=CFG.wordmarkPosition||'left';
  var row=brand.parentElement;
  if(row){
    var st=getComputedStyle(row);
    if(st.position==='static')row.style.position='relative';
    brand.style.position='';brand.style.left='';brand.style.transform='';
    brand.style.marginLeft='';brand.style.marginRight='';brand.style.order='';
    if(pos==='center'){
      brand.style.position='absolute';brand.style.left='50%';brand.style.transform='translateX(-50%)';
      brand.style.maxWidth=window.innerWidth<768?'56%':'46%';brand.style.justifyContent='center';
      brand.style.display='flex';brand.style.alignItems='center';
      row.style.paddingLeft=window.innerWidth<768?'':'0';
    }else if(pos==='right'){
      brand.style.order='9';brand.style.marginLeft='auto';
      row.style.display='flex';row.style.alignItems='center';
    }else{
      brand.style.order='';
    }
  }
  d.documentElement.setAttribute('data-ax-wm',pos);
  var cls=one('.main-nav');
  if(cls){
    cls.style.paddingInlineStart=pos==='center'&&window.innerWidth>=900?'0':'';
  }
}
function paintHero(){
  if(!CFG.wideHero)return;
  if(!CFG.heroDesktop&&!CFG.heroMobile)return;
  var wide=window.matchMedia('(min-width:900px)').matches;
  var src=wide?(CFG.heroDesktop||CFG.heroMobile):(CFG.heroMobile||CFG.heroDesktop);
  if(!src)return;
  var imgs=all('.hero__media-img,.hero__image img,.hero-media img');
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
    var fresh={};
    data.products.forEach(function(p){if(p&&p.is_new)fresh[String(p.slug)]=1});
    if(!Object.keys(fresh).length)return;
    var mark=function(){
      var links=all('a[href*="/product/"]');
      for(var i=0;i<links.length;i++){
        var a=links[i];
        var href=a.getAttribute('href')||'';
        var slug=href.split('/product/')[1];
        if(!slug)continue;
        slug=slug.split(/[?#]/)[0].replace(/\\/+$/,'');
        if(!fresh[slug])continue;
        var host=a,depth=0;
        while(host&&depth<4&&!host.querySelector('img')){host=host.parentElement;depth++}
        if(!host)continue;
        if(host.querySelector('.ax-new'))continue;
        if(getComputedStyle(host).position==='static')host.setAttribute('data-ax-card','1');
        var pill=d.createElement('span');
        pill.className='ax-new';
        pill.textContent='NEW';
        host.appendChild(pill);
      }
    };
    mark();
    if(d.body&&window.MutationObserver){
      var obs=new MutationObserver(mark);
      obs.observe(d.body,{childList:true,subtree:true});
      setTimeout(function(){try{obs.disconnect()}catch(e){}},20000);
    }
  }).catch(function(){});
}
function cart(){
  var legacy=['cart','cart_v1','cart_items','bag','anaxx_cart','anaxx-cart','anaxx_cart_v1'];
  for(var i=0;i<legacy.length;i++){try{if(localStorage.getItem(legacy[i]))localStorage.removeItem(legacy[i])}catch(e){}}
  if(!CFG.newness)return;
  var key=CFG.cartKey;
  var raw=null;
  try{raw=localStorage.getItem(key)}catch(e){return}
  if(!raw)return;
  var items=null;
  try{items=JSON.parse(raw)}catch(e){try{localStorage.removeItem(key)}catch(_){}return}
  if(!Array.isArray(items))return;
  if(!items.length)return;
  fetch(CFG.newness,{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(data){
    if(!data||!Array.isArray(data.products))return;
    var known={},matched=0;
    data.products.forEach(function(p){
      if(!p)return;
      if(p.id)known[String(p.id)]=1;
      if(p.slug)known[String(p.slug)]=1;
    });
    var kept=[];
    for(var i=0;i<items.length;i++){
      var it=items[i];
      if(!it||typeof it!=='object')continue;
      var pid=it.productId||it.product_id||(it.product&&it.product.id)||it.id||it.slug;
      var sid=it.storeSlug||it.store_slug||(it.store&&it.store.slug);
      if(sid&&String(sid)!==CFG.slug)continue;
      if(pid&&known[String(pid)]){kept.push(it);matched++}
    }
    if(!data.products.length){
      try{localStorage.setItem(key,'[]')}catch(e){}
      return;
    }
    if(!matched)return;
    if(kept.length!==items.length){
      try{localStorage.setItem(key,JSON.stringify(kept))}catch(e){}
    }
  }).catch(function(){});
}
function boot(){
  paintWordmark();placeWordmark();paintHero();badges();cart();
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',boot);else boot();
// The served bundle is client rendered: .brand/.hero__media-img usually mount
// after this script has run, so a boot-time pass finds nothing and the uploaded
// wordmark never paints. Re-apply once the real nodes appear.
function remount(){try{paintWordmark();placeWordmark();paintHero()}catch(e){}}
try{
  var mo=new MutationObserver(function(){remount()});
  mo.observe(d.documentElement,{childList:true,subtree:true});
  setTimeout(function(){remount();try{mo.disconnect()}catch(e){}},15000);
}catch(e){}
addEventListener('resize',function(){placeWordmark();paintHero()},{passive:true});
})();`;
  return `<script data-ax-chrome>${script}</script>`;
}

/** Everything a template page needs in <head>: favicon, wordmark and chrome CSS. */
export function storeChromeHead(
  store: { slug: string; theme?: unknown; whatsapp_number?: string | null },
  fallbackFavicon: string,
  opts: { trustedMobileRow?: boolean } = {}
): string {
  return (
    faviconTags(store.theme, fallbackFavicon) +
    '\n    ' +
    chromeCss(store.theme, opts).trim()
  );
}

/** Everything a template page needs before </body>: the floating button and the client harness. */
export function storeChromeBody(
  store: { slug: string; theme?: unknown; whatsapp_number?: string | null },
  newnessUrl: string,
  opts: { wideHero?: boolean; whatsappLabel?: string } = {}
): string {
  const label = opts.whatsappLabel || copyFor(store.theme, 'whatsapp_cta', 'Chat with us');
  const button = whatsappFloatFor(store, label);
  const script = chromeScript(store, {
    newnessUrl,
    wideHero: opts.wideHero,
    cartKey: `${store.slug}_cart_v1`,
  });
  return `${button ? `\n    ${button}` : ''}\n    ${script}\n  `;
}

/** Inject the head block and the pre-</body> block into a served HTML shell. */
export function applyStoreChrome(
  html: string,
  store: { slug: string; theme?: unknown; whatsapp_number?: string | null },
  fallbackFavicon: string,
  newnessUrl: string,
  opts: { trustedMobileRow?: boolean; wideHero?: boolean; whatsappLabel?: string } = {}
): string {
  let out = html;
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
  products: Array<{ id?: string; slug?: string | null; created_at?: string | null; is_new?: boolean | null }>,
  now = Date.now()
): Array<{ id: string; slug: string; created_at: string | null; is_new: boolean }> {
  return products.map((p) => ({
    id: String(p.id || ''),
    slug: String(p.slug || ''),
    created_at: p.created_at || null,
    is_new: p.is_new === true || isNewWithin(p.created_at, now),
  }));
}
