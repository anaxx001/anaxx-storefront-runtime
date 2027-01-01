import { initials } from '../lib/format';
import { categoryHref, productHref, storeHref, storePath } from '../lib/paths';
import { socialIcon } from '../lib/socials';
import { CONTACT_FOR_PRICE, slugifyCategory, type ViewModel, type ProductView } from '../lib/view-model';
import { HERO_DESKTOP_MEDIA_QUERY, HERO_MOBILE_MEDIA_QUERY } from '../lib/hero-breakpoint';

/* ── escaping ─────────────────────────────────────────────────────────── */
export function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function attrUrl(url: string): string {
  return esc(url).replace(/\s/g, '%20');
}

/**
 * JSON island for the client. `<` is escaped so a product name containing
 * "</script>" cannot break out of the tag.
 */
export function jsonIsland(value: unknown): string {
  const json = JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return `<script type="application/json" id="anaxx-products">${json}</script>`;
}

export const WA_PATH =
  'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.9-6.1c-.3-.2-1.7-.8-2-.9-.3-.1-.5-.2-.7.1-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1a8.2 8.2 0 0 1-2.4-1.5 9 9 0 0 1-1.6-2c-.2-.3 0-.4.1-.6l.6-.7c.1-.2.1-.4 0-.5-.1-.2-.7-1.6-.9-2.1-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.2.2 2 3.1 4.9 4.3 1.7.7 2.4.7 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.2-.3-.3-.6-.4Z';

export function waIcon(size = 16): string {
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${WA_PATH}"/></svg>`;
}

/*
 * Small line icons for the trust cards and the story block. Stroked, 24x24,
 * currentColor, no icon font and no network request. Nothing here is a brand
 * mark: they are generic shapes so every store can use them unchanged.
 */
const ICO: Record<string, string> = {
  bag: '<path d="M5.5 8h13l-1.1 12H6.6L5.5 8Z"/><path d="M9 8V6.4a3 3 0 0 1 6 0V8"/>',
  tag: '<path d="M20.4 13.6 13 21a1.9 1.9 0 0 1-2.7 0L3.6 14.3V3.6h10.7l6.1 6.1a1.9 1.9 0 0 1 0 2.7Z"/><circle cx="7.6" cy="7.6" r="1.3"/>',
  truck: '<path d="M2.8 6.6h10.4v10.2H2.8z"/><path d="M13.2 10.4h3.6l3.4 3.4v3H13.2z"/><circle cx="6.8" cy="18.4" r="1.7"/><circle cx="16.8" cy="18.4" r="1.7"/>',
  check: '<path d="M20 6.5 9.4 17 4.4 12"/>',
  chat: '<path d="M20.5 12.2c0 3.9-3.8 7-8.5 7a9.9 9.9 0 0 1-2.9-.4L4 20.4l1.4-3.4a6.5 6.5 0 0 1-2-4.8c0-3.9 3.8-7 8.6-7s8.5 3.1 8.5 7Z"/>',
  hanger: '<path d="M12 8.6a2.1 2.1 0 1 1 2.1-2.1"/><path d="M12 8.6 3.6 15.2a1.4 1.4 0 0 0 .8 2.5h15.2a1.4 1.4 0 0 0 .8-2.5L12 8.6Z"/>',
  pin: '<path d="M12 21s6.5-6 6.5-10.5A6.5 6.5 0 0 0 5.5 10.5C5.5 15 12 21 12 21Z"/><circle cx="12" cy="10.3" r="2.3"/>',
  star: '<path d="m12 3.8 2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8L12 3.8Z"/>',
};

export function ico(name: string, size = 18): string {
  const path = ICO[name] ?? ICO.check;
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

/* ── chrome ───────────────────────────────────────────────────────────── */
/**
 * A store with no logo gets its OWN initials in a themed tile. It used to
 * render one bare letter with no surface, and before that the runtime mark,
 * which is wrong on a client's shop: the header is their brand, not Anaxx's.
 * Two initials at most, matching the footer mark.
 */
function storeInitials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const first = words[0]?.[0] ?? 'A';
  const second = words.length > 1 ? words[1][0] ?? '' : '';
  return (first + second).toUpperCase() || 'A';
}

function logoMark(vm: ViewModel): string {
  if (vm.logoUrl) {
    return `<img class="brand__logo" src="${attrUrl(vm.logoUrl)}" alt="${esc(vm.name)}" width="280" height="50" decoding="async">`;
  }
  return `<span class="brand__mark" aria-hidden="true">${esc(storeInitials(vm.name))}</span>`;
}


// floating mobile bottom nav: thumb-sized destinations pinned to the bottom of
// the phone screen, rendered under 860px only. Server-rendered so it exists
// before JS, and every item is a real link or a real button, so there are no
// dead controls. It carries only what the store actually has (categories,
// cart, a WhatsApp number) and steps out of the way when the buy bar or the
// menu is up.
export function tabbar(vm: ViewModel): string {
  const contact = vm.whatsapp.contactUrl;
  const items: string[] = [];
  // Growth nav points at real pages; starter nav stays the hash anchors of the
  // single page it actually renders (byte-identical to before the growth pages).
  const pages = vm.nav.pages;
  items.push(
    pages
      ? `<a class="tab__i" href="${esc(vm.nav.shop)}" data-tab="shop">${tabIcon('shop')}<span>Shop</span></a>`
      : `<a class="tab__i" href="${attrUrl(vm.nav.shop)}" data-tab="collection">${tabIcon('shop')}<span>Shop</span></a>`
  );
  if (vm.categories.length) {
    items.push(
      pages
        ? `<a class="tab__i" href="${esc(vm.nav.categories)}" data-tab="categories">${tabIcon('cats')}<span>Categories</span></a>`
        : `<a class="tab__i" href="${attrUrl(vm.nav.categories)}" data-tab="categories">${tabIcon('cats')}<span>Categories</span></a>`
    );
  }
  if (vm.features.cart) {
    items.push(
      pages
        ? `<a class="tab__i" href="${esc(vm.nav.cart)}" data-cart-open data-tab="cart" aria-controls="cart" aria-label="Cart">${tabIcon(
            'cart'
          )}<span>Cart</span><span class="tab__n" data-cart-count hidden>0</span></a>`
        : `<button class="tab__i" type="button" data-cart-open aria-controls="cart" aria-label="Open cart">${tabIcon(
            'cart'
          )}<span>Cart</span><span class="tab__n" data-cart-count hidden>0</span></button>`
    );
  }
  if (contact) {
    items.push(
      `<a class="tab__i tab__i--wa" href="${esc(
        contact
      )}" target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp">${waIcon(
        20
      )}<span>WhatsApp</span></a>`
    );
  }
  if (items.length < 2) return '';
  return `<nav class="tabbar" id="tabbar" aria-label="Store quick actions">${items.join('')}</nav>`;
}

function tabIcon(kind: 'shop' | 'cats' | 'cart'): string {
  const st =
    'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
  if (kind === 'shop') {
    return `<svg class="tab__svg" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" ${st}><path d="M6 8h12l-1 11H7L6 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>`;
  }
  if (kind === 'cats') {
    return `<svg class="tab__svg" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" ${st}><rect x="4" y="4" width="7" height="7" rx="1.4"/><rect x="13" y="4" width="7" height="7" rx="1.4"/><rect x="4" y="13" width="7" height="7" rx="1.4"/><rect x="13" y="13" width="7" height="7" rx="1.4"/></svg>`;
  }
  return `<svg class="tab__svg" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" ${st}><path d="M4 6h2l2.2 9.2a2 2 0 0 0 1.95 1.55h6.9a2 2 0 0 0 1.94-1.5L21 8H6.6"/><circle cx="10" cy="20" r="1.1"/><circle cx="17.5" cy="20" r="1.1"/></svg>`;
}

/* The header cart is an icon, not the word "Cart": the owner's rule is icons
 * over words everywhere. Same stroked cart as the tab bar, currentColor, no
 * icon font and no request, and the word survives for screen readers only.
 * The count badge is untouched and the button keeps its 44px touch height. */
function cartGlyph(size = 18): string {
  return `<svg class="cartbtn__ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 6h2l2.2 9.2a2 2 0 0 0 1.95 1.55h6.9a2 2 0 0 0 1.94-1.5L21 8H6.6"/><circle cx="10" cy="20" r="1.1"/><circle cx="17.5" cy="20" r="1.1"/></svg>`;
}

export function header(vm: ViewModel): string {
  const contact = vm.whatsapp.contactUrl;
  const displayName = vm.displayName || vm.name;
  return `<header class="head">
  <div class="wrap head__inner">
    <a class="brand${vm.logoUrl ? ' brand--image' : ''}" href="${esc(vm.nav.pages ? vm.nav.home : '#main')}" aria-label="${esc(displayName)} — top of page">
      ${logoMark(vm)}
      ${vm.logoUrl ? '' : `<span class="brand__word" data-long="${displayName.length > 14 ? '1' : '0'}" title="${esc(displayName)}">${esc(displayName)}</span>`}
    </a>
    <nav class="head__nav" aria-label="Primary">
      <a href="${esc(vm.nav.shop)}">Shop</a>
      ${vm.categories.length ? `<a href="${esc(vm.nav.categories)}">Categories</a>` : ''}
      ${vm.nav.about ? `<a href="${esc(vm.nav.about)}">About</a>` : ''}
      <a href="${esc(vm.nav.pages ? vm.nav.contact : '#contact')}">Contact</a>
    </nav>
    <button class="navbtn" type="button" data-nav-open aria-controls="navpanel" aria-expanded="false" aria-label="Open menu">
      <span class="navbtn__bars" aria-hidden="true"></span>
    </button>
    ${
      vm.features.cart
        ? vm.nav.pages
          ? `<a class="cartbtn" href="${esc(vm.nav.cart)}" data-cart-open aria-controls="cart" aria-label="Cart" title="Cart">${cartGlyph(18)}<span class="sr-only">Cart</span><span class="cartbtn__n" data-cart-count hidden>0</span></a>`
          : `<button class="cartbtn" type="button" data-cart-open aria-controls="cart" aria-label="Open cart" title="Cart">${cartGlyph(18)}<span class="sr-only">Cart</span><span class="cartbtn__n" data-cart-count hidden>0</span></button>`
        : ''
    }
    ${
      contact
        ? `<a class="btn btn--wa head__cta" href="${esc(contact)}" target="_blank" rel="noopener noreferrer">${waIcon(15)}<span>WhatsApp</span></a>`
        : ''
    }
  </div>
</header>
${
  /* Mobile menu. Server-rendered so it exists before JS runs; the CSS keeps it
     display:none until 860px and app.js only adds the behaviour. */
  `<div class="navpanel" id="navpanel" role="dialog" aria-modal="true" aria-label="Menu" hidden>
  <div class="navpanel__head">
    <span class="navpanel__brand" title="${esc(displayName)}">${esc(displayName)}</span>
    <button class="navpanel__close" type="button" data-nav-close aria-label="Close menu">
      <span aria-hidden="true">&#10005;</span>
    </button>
  </div>
  <nav class="navpanel__nav" aria-label="Store">
    <a href="${esc(vm.nav.shop)}">Shop<span aria-hidden="true">&#8594;</span></a>
    ${vm.categories.length ? `<a href="${esc(vm.nav.categories)}">Categories<span aria-hidden="true">&#8594;</span></a>` : ''}
    ${vm.nav.about ? `<a href="${esc(vm.nav.about)}">About<span aria-hidden="true">&#8594;</span></a>` : ''}
    <a href="${esc(vm.nav.pages ? vm.nav.contact : '#contact')}">Contact<span aria-hidden="true">&#8594;</span></a>
  </nav>
  ${
    contact
      ? `<a class="btn btn--wa navpanel__cta" href="${esc(contact)}" target="_blank" rel="noopener noreferrer">${waIcon(
          16
        )}<span>Chat on WhatsApp</span></a>`
      : ''
  }
</div>`
}${tabbar(vm)}`;
}

/* ── hero ─────────────────────────────────────────────────────────────── */
/**
 * The strip under the hero CTAs: a scroll cue plus three facts that are read
 * straight off the store, so it can never claim something the catalogue does
 * not back up. Empty store = no strip.
 */
function heroFoot(vm: ViewModel): string {
  if (!vm.counts.products) return '';
  const marks = [
    `${vm.counts.products} ${vm.counts.products === 1 ? 'piece' : 'pieces'}`,
    `${vm.counts.categories} ${vm.counts.categories === 1 ? 'category' : 'categories'}`,
    `Prices in ${vm.currency}`,
  ];
  return `<div class="hero__foot">
      <a class="hero__cue" href="${attrUrl(vm.nav.shop)}"><span class="hero__cue-dot" aria-hidden="true"></span><span>Scroll to the collection</span></a>
      <ul class="hero__marks">${marks
        .map((m) => `<li class="hero__mark">${esc(m)}</li>`)
        .join('')}</ul>
    </div>`;
}

/** Responsive hero media shared by every palette/layout: the desktop asset
 * is selected only at desktop widths; the ordinary hero remains the mobile
 * image and the fallback when no desktop upload exists. */
function heroPicture(vm: ViewModel, width: number, height: number): string {
  const desktopSource = vm.hero.desktopImage
    ? `<source media="${HERO_DESKTOP_MEDIA_QUERY}" srcset="${attrUrl(vm.hero.desktopImage)}">`
    : '';
  const mobileSource = vm.hero.mobileImage
    ? `<source media="${HERO_MOBILE_MEDIA_QUERY}" srcset="${attrUrl(vm.hero.mobileImage)}">`
    : '';
  const position = vm.hero.desktopImage
    ? ` style="--hero-desktop-position:${esc(vm.hero.desktopPosition)}"`
    : '';
  return `<picture class="hero__picture"${position}>${desktopSource}${mobileSource}<img src="${attrUrl(vm.hero.image!)}" alt="${esc(vm.hero.imageAlt)}" width="${width}" height="${height}" fetchpriority="high" decoding="async"></picture>`;
}
function heroFullbleed(vm: ViewModel): string {
  const cta = vm.whatsapp.contactUrl;
  return `<section class="hero hero--bleed"${vm.hero.image ? '' : ' data-plain="1"'} aria-labelledby="hero-title">
  ${
    vm.hero.image
      ? `<div class="hero__media">${heroPicture(vm, 1600, 1200)}</div>`
      : ''
  }
  <div class="hero__scrim" aria-hidden="true"></div>
  <div class="wrap hero__body">
    <p class="eyebrow hero__eyebrow">${esc(vm.hero.eyebrow)}</p>
    <h1 class="hero__title" id="hero-title">${vm.hero.lines
      .map((l, i) => `<span${i ? ' class="hero__line-2"' : ''}>${esc(l)}</span>`)
      .join(' ')}</h1>
    <p class="hero__lede">${esc(vm.hero.lede)}</p>
    <div class="hero__actions">
      <a class="btn btn--solid btn--lg" href="${attrUrl(vm.nav.shop)}">Shop the collection</a>
      ${
        cta
          ? `<a class="btn btn--ghost" href="${esc(cta)}" target="_blank" rel="noopener noreferrer">${waIcon(
              15
            )}<span>Chat on WhatsApp</span></a>`
          : ''
      }
    </div>
    ${heroFoot(vm)}
  </div>
</section>`;
}

function heroSplit(vm: ViewModel): string {
  const cta = vm.whatsapp.contactUrl;
  const [first, second] = vm.hero.lines;
  // An owner-selected hero asset opts into the transparent cutout composition.
  // Product-photo fallbacks keep the established split/full-bleed treatment.
  const cutout = Boolean(vm.theme.palette.hero_image_url && vm.hero.image && /\.png(?:[?#]|$)/i.test(vm.hero.image));
  return `<section class="hero hero--split${cutout ? ' hero--cutout' : ''}"${cutout ? ' data-hero-cutout="1"' : ''} aria-labelledby="hero-title">
  <div class="hero__panel">
    <p class="eyebrow">${esc(vm.hero.eyebrow)}</p>
    <h1 class="hero__title hero__title--split" id="hero-title">
      <span>${esc(first ?? vm.name)}</span>
      ${second ? `<em>${esc(second)}</em>` : ''}
    </h1>
    <p class="hero__lede">${esc(vm.hero.lede)}</p>
    <div class="hero__actions">
      <a class="btn btn--solid" href="${attrUrl(vm.nav.shop)}">Browse every piece</a>
      ${
        cta
          ? `<a class="btn btn--ghost" href="${esc(cta)}" target="_blank" rel="noopener noreferrer">${waIcon(
              15
            )}<span>WhatsApp</span></a>`
          : ''
      }
    </div>
    <dl class="hero__stats">
      <div><dt>Pieces</dt><dd>${vm.counts.products}</dd></div>
      <div><dt>Categories</dt><dd>${vm.counts.categories}</dd></div>
      <div><dt>Priced in</dt><dd>${esc(vm.currency)}</dd></div>
    </dl>
  </div>
  <div class="hero__figure"${vm.hero.image ? '' : ' data-empty="1"'}>
    ${
      vm.hero.image
        ? heroPicture(vm, 1200, 1500)
        : ''
    }
  </div>
</section>`;
}

export function hero(vm: ViewModel): string {
  if (!vm.products.length) return '';
  const uploadedPng = Boolean(
    vm.theme.palette.hero_image_url &&
    vm.hero.image &&
    /\.png(?:[?#]|$)/i.test(vm.hero.image)
  );
  if (uploadedPng || vm.theme.layout === 'split' || vm.theme.layout === 'plain') return heroSplit(vm);
  return heroFullbleed(vm);
}

/* ── assurance strip ──────────────────────────────────────────────────── */
export function assurance(vm: ViewModel): string {
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const open = Boolean(vm.whatsapp.contactUrl);
  const items: Array<[string, string, string]> = [
    [
      'bag',
      open ? 'Order in the chat' : 'Ordering not open yet',
      open
        ? `${n(vm.counts.products, 'piece', 'pieces')} across ${n(
            vm.counts.categories,
            'category',
            'categories'
          )}, sent to ${vm.name} as one WhatsApp message.`
        : 'This store has not published a WhatsApp number yet, so ordering stays off.',
    ],
    [
      'truck',
      'Delivery agreed in chat',
      open
        ? 'Delivery cost and timing are settled with the store in that same conversation.'
        : 'Delivery is agreed with the store once ordering opens.',
    ],
    [
      'check',
      'No account, no card',
      'Nothing is charged on this page. The cart stays on this device until you send it.',
    ],
  ];
  return `<section class="assure" aria-label="Store notes">
  <div class="wrap assure__inner">
    ${items
      .map(
        ([icon, t, d]) =>
          `<div class="assure__item"><span class="assure__ico" aria-hidden="true">${ico(
            icon,
            17
          )}</span><div class="assure__copy"><p class="assure__t">${esc(t)}</p><p class="assure__d">${esc(
            d
          )}</p></div></div>`
      )
      .join('')}
  </div>
</section>`;
}

/* ── customer reviews ─────────────────────────────────────────────────── */
function reviewStars(rating: number | null): string {
  const stars = Array.from({ length: 5 }, (_, i) => {
    const rated = rating !== null && i < rating;
    return `<svg class="review__star${rated ? ' is-rated' : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.35 14.96 8.34 21.57 9.3 16.78 13.97 17.91 20.58 12 17.47 6.09 20.58 7.22 13.97 2.43 9.3 9.04 8.34 12 2.35Z"/></svg>`;
  }).join('');
  return `<span class="review__stars"${rating === null ? ' aria-label="No rating supplied"' : ` role="img" aria-label="${rating} out of 5 stars"`}> ${stars}</span>`;
}

export function reviewsSection(vm: ViewModel): string {
  if (!vm.reviews.length) return '';
  const cards = vm.reviews.map((r) => {
    const photo = r.photo_url
      ? `<img class="review__avatar" src="${attrUrl(r.photo_url)}" alt="" loading="lazy" decoding="async">`
      : '';
    const date = r.review_date
      ? `<time class="review__date" datetime="${esc(r.review_date)}">${esc(new Date(r.review_date + 'T00:00:00').toLocaleDateString('en', { year: 'numeric', month: 'short' }))}</time>`
      : '';
    return `<article class="review">
      <div class="review__top">${photo}<div class="review__identity"><h3 class="review__name">${esc(r.customer_name)}</h3>${date}</div></div>
      ${r.rating === null ? '' : reviewStars(r.rating)}
      <blockquote class="review__quote">${esc(r.quote)}</blockquote>
    </article>`;
  }).join('');
  return `<section class="section reviews" id="customer-reviews" aria-labelledby="reviews-title">
    <div class="wrap">
      <div class="sec-head"><div class="sec-head__main"><p class="eyebrow">Customer words</p><h2 class="sec-title" id="reviews-title">Loved by customers</h2><p class="sec-note">Shared with permission.</p></div></div>
      <div class="reviews__grid">${cards}</div>
    </div>
  </section>`;
}

/* ── catalogue ────────────────────────────────────────────────────────── */
export function productCard(p: ProductView, vm: ViewModel): string {
  const { features } = vm;
  const badges = [
    p.discount ? `<span class="badge">−${p.discount}%</span>` : '',
    p.outOfStock
      ? '<span class="badge badge--out">Sold out</span>'
      : p.lowStock
        ? '<span class="badge badge--low">Low stock</span>'
        : '',
  ]
    .filter(Boolean)
    .join('');
  const canAdd = features.cart && !p.outOfStock;
  return `<article class="card${p.outOfStock ? ' is-out' : ''}" data-card data-id="${esc(
    p.id
  )}" data-cat="${esc(p.category)}" data-price="${p.priced ? p.price : ''}" data-priced="${
    p.priced ? '1' : '0'
  }" data-name="${esc(p.name.toLowerCase())}" data-price-label="${esc(p.priceLabel)}" data-stock="${
    p.outOfStock ? 'out' : 'in'
  }">
  <div class="card__media">
    ${
      p.image
        ? `<img class="card__img" src="${attrUrl(p.image)}" alt="${esc(
            p.alt
          )}" width="900" height="1200" loading="lazy" decoding="async">`
        : ''
    }
    <div class="card__fallback"${p.image ? ' hidden' : ''} aria-hidden="true"><span>${esc(
      initials(p.name)
    )}</span></div>
    ${badges}
    ${
      features.quickView
        ? `<button class="card__qv" type="button" data-qv="${esc(
            p.id
          )}" aria-haspopup="dialog" aria-label="Quick view of ${esc(p.name)}">Quick view</button>`
        : ''
    }
  </div>
  <div class="card__body">
    <p class="card__cat">${esc(p.category)}</p>
    <h3 class="card__name"><a class="card__link" href="${attrUrl(p.href)}">${esc(p.name)}</a></h3>
    <p class="card__price"><span class="card__now"${
      p.priced ? '' : ' data-ask="1"'
    }>${esc(p.priceLabel)}</span>${
      p.priceWasLabel ? `<s class="card__was">${esc(p.priceWasLabel)}</s>` : ''
    }</p>
  </div>
  <div class="card__actions">
    ${
      canAdd
        ? `<button class="card__add" type="button" data-add="${esc(p.id)}" data-name="${esc(
            p.name
          )}" data-price="${p.priced ? p.price : ''}" data-priced="${p.priced ? '1' : '0'}" data-price-label="${esc(
            p.priceLabel
          )}" aria-label="Add ${esc(p.name)} to cart">Add to cart</button>`
        : ''
    }
    ${
      p.orderUrl
        ? `<a class="card__wa" href="${esc(p.orderUrl)}" target="_blank" rel="noopener noreferrer">${waIcon(
            14
          )}<span>${p.priced ? 'Order on WhatsApp' : 'Ask the price'}</span></a>`
        : `<span class="card__wa is-disabled" aria-disabled="true">${
            p.outOfStock ? 'Sold out' : 'Ordering unavailable'
          }</span>`
    }
  </div>
</article>`;
}

export function toolbar(vm: ViewModel): string {
  const { filters, sort, search } = vm.features;
  if (!filters && !sort && !search) return '';
  const chips = [
    `<button type="button" class="chip is-on" data-filter="all" aria-pressed="true">All <span class="chip__n">${vm.counts.products}</span></button>`,
    ...vm.categories.map(
      (c) =>
        `<button type="button" class="chip" data-filter="${esc(
          c.category
        )}" aria-pressed="false">${esc(c.category)} <span class="chip__n">${c.count}</span></button>`
    ),
  ].join('');
  return `<div class="toolbar">
    ${
      search
        ? `<div class="toolbar__search">
      <label class="sr-only" for="search">Search this store</label>
      <input class="search" id="search" type="search" name="q" placeholder="Search pieces or categories" autocomplete="off" spellcheck="false" data-search>
      <button class="search__clear" type="button" data-search-clear aria-label="Clear search" hidden>&times;</button>
    </div>`
        : ''
    }
    <div class="toolbar__row">
      ${
        filters
          ? `<div class="chips" role="group" aria-label="Filter by category">${chips}</div>`
          : ''
      }
      ${
        sort
          ? `<div class="toolbar__sort">
        <label class="toolbar__label" for="sort">Sort</label>
        <select id="sort" class="select">
          <option value="featured">Featured</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="name">Name A to Z</option>
        </select>
      </div>`
          : ''
      }
    </div>
    <p class="toolbar__status" id="grid-status" role="status" aria-live="polite">Showing all ${
      vm.counts.products
    } pieces</p>
  </div>`;
}

export function emptyCatalogue(vm: ViewModel): string {
  return `<div class="empty">
    <p class="empty__t">Nothing published yet</p>
    <p class="empty__d">This store has no visible products right now. New pieces appear here the moment they are published.</p>
    ${
      vm.whatsapp.contactUrl
        ? `<a class="btn btn--solid" href="${esc(
            vm.whatsapp.contactUrl
          )}" target="_blank" rel="noopener noreferrer">${waIcon(15)}<span>Ask on WhatsApp</span></a>`
        : ''
    }
  </div>`;
}

/** The catalogue section. Also served alone for client-side retry (`?partial=catalog`). */
export function collection(vm: ViewModel): string {
  const products = vm.products;
  return `<section class="section" id="collection" aria-labelledby="collection-title">
  <div class="wrap">
    <div class="sec-head">
      <div class="sec-head__main">
        <p class="eyebrow">The collection</p>
        <h2 class="sec-title" id="collection-title">${esc(vm.name)}</h2>
        ${vm.tagline ? `<p class="sec-note">${esc(vm.tagline)}</p>` : ''}
      </div>
      <div class="sec-head__side">${
        products.length
          ? `<span class="sec-count">${vm.counts.products} ${
              vm.counts.products === 1 ? 'piece' : 'pieces'
            }</span>`
          : ''
      }${
        vm.whatsapp.contactUrl
          ? `<a class="sec-link" href="${esc(
              vm.whatsapp.contactUrl
            )}" target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a>`
          : ''
      }</div>
    </div>
    ${
      products.length
        ? `${toolbar(vm)}<div class="grid" id="product-grid">${products
            .map((p) => productCard(p, vm))
            .join('')}<div class="nores" id="no-results" hidden>
        <p class="nores__t">No pieces match this filter.</p>
        <p class="nores__d">Try a different word, or clear the filters to see everything in the collection.</p>
        <button class="btn btn--ghost btn--sm" type="button" data-clear-filters>Clear filters</button>
      </div></div>`
        : emptyCatalogue(vm)
    }
  </div>
</section>`;
}

/* ── fact ticker ──────────────────────────────────────────────────────── */
/**
 * The scrolling strip under the hero. Every item is a fact read off the store
 * (counts, currency, whether WhatsApp ordering is open), never a marketing
 * claim, so it stays true for any store with zero customisation. Two identical
 * groups make the loop seamless; the second is hidden from screen readers.
 */
export function ticker(vm: ViewModel): string {
  const items: Array<[string, string]> = [];
  if (vm.whatsapp.contactUrl) items.push(['chat', 'Order on WhatsApp']);
  if (vm.counts.products)
    items.push([
      'hanger',
      `${vm.counts.products} ${vm.counts.products === 1 ? 'piece' : 'pieces'} live`,
    ]);
  if (vm.counts.categories > 1)
    items.push([
      'bag',
      `${vm.counts.categories} ${vm.counts.categories === 1 ? 'category' : 'categories'}`,
    ]);
  items.push(['tag', `Prices in ${vm.currency}`]);
  if (vm.whatsapp.contactUrl) items.push(['truck', 'Delivery agreed in chat']);
  items.push(['check', 'No account needed']);
  if (items.length < 3) return '';
  const group = (hidden: boolean) =>
    `<ul class="ticker__group"${hidden ? ' aria-hidden="true"' : ''}>${items
      .map(([icon, t]) => `<li class="ticker__item">${ico(icon, 13)}<span>${esc(t)}</span></li>`)
      .join('')}</ul>`;
  return `<section class="ticker" aria-label="Store facts">
  <div class="ticker__track">${group(false)}${group(true)}</div>
</section>`;
}

/* ── categories ───────────────────────────────────────────────────────── */
/**
 * "Shop by category" as an image mosaic. The tile art is the first product
 * image in that category, so a store needs no extra artwork to get a proper
 * category band. A store whose products have no images falls back to the plain
 * text list instead of rendering empty tiles.
 */
export function categoriesSection(vm: ViewModel): string {
  const cats = vm.categories.filter((c) => c.count > 0);
  if (!cats.length || !vm.products.length) return '';
  const tiles: Array<{ name: string; count: number; img: string }> = [];
  for (const c of cats.slice(0, 6)) {
    const withImg = vm.products.find((p) => p.category === c.category && p.image);
    if (withImg && withImg.image) tiles.push({ name: c.category, count: c.count, img: withImg.image });
  }
  const head = `<div class="sec-head">
      <div class="sec-head__main">
        <p class="eyebrow">Browse</p>
        <h2 class="sec-title" id="cats-title">Shop by category</h2>
      </div>
      <div class="sec-head__side"><a class="sec-link" href="${attrUrl(vm.nav.shop)}">All ${vm.counts.products} ${
        vm.counts.products === 1 ? 'piece' : 'pieces'
      }</a></div>
    </div>`;
  const body =
    tiles.length >= 2
      ? `<div class="mos">${tiles
          .map(
            (t) =>
              `<a class="mos__cell" href="${attrUrl(vm.nav.shop)}" data-scroll-cat="${esc(
                t.name
              )}"><img src="${attrUrl(t.img)}" alt="" width="600" height="750" loading="lazy" decoding="async"><span class="mos__veil" aria-hidden="true"></span><span class="mos__body"><span class="mos__label">${esc(
                t.name
              )}</span><span class="mos__meta">${t.count} ${
                t.count === 1 ? 'piece' : 'pieces'
              }</span><span class="mos__go">Shop</span></span></a>`
          )
          .join('')}</div>`
      : `<ul class="catlist">${cats
          .map(
            (c) =>
              `<li><a class="catlist__a" href="${attrUrl(vm.nav.shop)}" data-scroll-cat="${esc(
                c.category
              )}"><span class="catlist__n">${esc(c.category)}</span><span class="catlist__c">${
                c.count
              } ${c.count === 1 ? 'piece' : 'pieces'}</span></a></li>`
          )
          .join('')}</ul>`;
  return `<section class="section section--cats" id="categories" aria-labelledby="cats-title">
  <div class="wrap">
    ${head}
    ${body}
  </div>
</section>`;
}

/* ── story band ───────────────────────────────────────────────────────── */
/**
 * The editorial band: a 4:5 image with the store's own numbers beside it. It
 * gives a zero-customisation store a real page spine between the grid and the
 * ordering panel. No image = the copy alone, never an empty frame.
 */
/**
 * REMOVED FROM THE PUBLIC RENDER.
 *
 * This block used to explain the runtime to shoppers: the store label, a price
 * note, the "live catalogue" line, catalogue statistics, the one-message and
 * from-the-store lines, and a repeated collection close. None of it was the
 * store's own copy, so the section is deleted from the page rather than hidden
 * with CSS. The body below is kept inert and deprecated only so no stale caller
 * can resurrect it silently.
 */
export function story(_vm: ViewModel): string {
  return '';
}

/**
 * Closing panel: the demos' treated ordering block.
 *
 * Three parts, each with a fallback:
 *   - the copy column, always present (it is the reason the band exists)
 *   - the numbered steps, only when the store can be ordered from at all, so a
 *     store with no WhatsApp number never shows instructions for a dead button
 *   - the side image, taken from the store's own hero or catalogue photo; with
 *     no photo at all the panel runs single-column instead of framing an empty
 *     rectangle.
 *
 * Step copy is written from what the runtime actually does (cart on: bag -> one
 * message; cart off: per-card message), so it is true on every store.
 */
export function contactBand(vm: ViewModel): string {
  const url = vm.whatsapp.contactUrl;
  const shots = vm.products.filter((p) => p.image);
  const media = vm.hero.image || shots[0]?.image || '';
  const mediaAlt = vm.hero.image ? vm.hero.imageAlt : shots[0]?.alt || vm.name;

  return `<section class="closing" id="contact" aria-labelledby="contact-title">
  <div class="wrap">
    <div class="closing__panel${media ? '' : ' closing__panel--flat'}">
      <div class="closing__copy">
        <p class="eyebrow closing__eyebrow">Contact</p>
        <h2 class="closing__title" id="contact-title">${
          url ? `Message ${esc(vm.name)}` : 'This store has no WhatsApp number yet'
        }</h2>
        <p class="closing__lede">${
          url
            ? `Send your order on WhatsApp. ${esc(
                vm.name
              )} confirms availability, delivery and payment in the chat.`
            : 'Ordering stays off until the store adds a WhatsApp number to its profile. The catalogue is still open to browse.'
        }</p>
        <div class="closing__actions">
          ${
            url
              ? `<a class="btn btn--wa btn--lg closing__cta" href="${esc(
                  url
                )}" target="_blank" rel="noopener noreferrer">${waIcon(18)}<span>Message ${esc(
                  vm.name
                )}</span></a>`
              : ''
          }
          ${
            vm.counts.products
              ? `<a class="btn btn--ghost closing__alt" href="${attrUrl(vm.nav.shop)}">${
                  url ? 'Keep browsing' : 'Browse the collection'
                }</a>`
              : ''
          }
        </div>
      </div>
      ${
        media
          ? `<figure class="closing__media"><img src="${attrUrl(
              media
            )}" alt="${esc(mediaAlt)}" width="900" height="1100" loading="lazy" decoding="async"></figure>`
          : ''
      }
    </div>
  </div>
</section>`;
}

/**
 * Public information bands.
 *
 * Two rules decide this section, and both come straight from the audit:
 *   - the skin-consultation band is gone. It was a skincare template hardcoded
 *     into a shared runtime, so a scarf shop was offering consultations.
 *   - only the store's own public hours (stores.pickup_note) render. The admin
 *     free-text field that once held an internal note is not read at all, and
 *     there is no static Port Harcourt address to fall back on.
 * No content, no section: not an empty heading, not filler.
 */
export function bands(vm: ViewModel): string {
  const hours = vm.bands.pickupSource === 'store' ? vm.bands.pickup.hours.trim() : '';
  if (!hours) return '';
  return `<section class="band" id="pickup" aria-labelledby="pickup-title">
  <div class="wrap band__inner">
    <p class="eyebrow">Visit ${esc(vm.name)}</p>
    <h2 class="band__title" id="pickup-title">Pickup and opening hours</h2>
    <p class="band__note">${esc(hours)}</p>
  </div>
</section>`;
}

/**
 * Footer: the demos' multi-column band.
 *
 * Columns are assembled from what the store actually holds and empty ones are
 * dropped, so a brand-new store with one category and no socials gets a
 * two-column foot, not a three-column grid with a hole in it. The legal row
 * always renders: it carries the year, the currency the prices are in and the
 * builder credit.
 */
export function footer(vm: ViewModel): string {
  const year = new Date().getFullYear();
  const url = vm.whatsapp.contactUrl;
  const cats = vm.categories.filter((c) => c.count > 0).slice(0, 4);
  const pieces = vm.counts.products;
  const pieceWord = pieces === 1 ? 'piece' : 'pieces';

  const col = (title: string, links: string[]): string =>
    links.length
      ? `<div class="foot__col"><p class="foot__h">${esc(title)}</p><ul class="foot__list">${links
          .map((l) => `<li>${l}</li>`)
          .join('')}</ul></div>`
      : '';

  const shop = pieces
    ? col('Shop', [
        `<a href="${attrUrl(vm.nav.shop)}">All ${pieces} ${pieceWord}</a>`,
        ...(cats.length >= 2
          ? cats.map(
              (c) =>
                `<a href="${attrUrl(
                  categoryHref(vm.slug, c.slug, vm.nav.pages, vm.preview)
                )}" data-scroll-cat="${esc(c.category)}">${esc(c.category)}</a>`
            )
          : []),
      ])
    : '';

  const storeLinks = [
    pieces ? `<a href="${attrUrl(vm.nav.shop)}">Collection</a>` : '',
    vm.categories.length ? `<a href="${attrUrl(vm.nav.categories)}">Categories</a>` : '',
    `<a href="#main">Back to top</a>`,
  ].filter(Boolean);
  const storeCol = col('The store', storeLinks);

  const contactCol = url
    ? col('Contact', [
        `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(
          vm.whatsapp.number || 'WhatsApp'
        )}</a>`,
        `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>`,
        `<span class="foot__note">Replies come from the store itself.</span>`,
      ])
    : col('Contact', [`<span class="foot__note">WhatsApp number not added yet.</span>`]);

  const cols = [shop, storeCol, contactCol].filter(Boolean).join('');
  const socials = vm.socials.length
    ? `<div class="foot__socialrow"><nav class="foot__social" aria-label="Social">${vm.socials
        .map(
          (s) =>
            `<a class="foot__social-link" href="${esc(
              s.href
            )}" target="_blank" rel="noopener noreferrer" aria-label="${esc(
              s.label
            )}" title="${esc(s.label)}">${socialIcon(s.key, 18)}</a>`
        )
        .join('')}</nav></div>`
    : '';

  return `<footer class="foot">
  <div class="wrap">
    <div class="foot__top">
      <div class="foot__brand">
        <a class="foot__mark" href="#main" aria-label="${esc(vm.name)} — top of page">
          ${logoMark(vm)}
          <span class="foot__word">${esc(vm.name)}</span>
        </a>
        ${vm.tagline ? `<p class="foot__tag">${esc(vm.tagline)}</p>` : ''}
        ${
          url
            ? `<a class="foot__wa" href="${esc(
                url
              )}" target="_blank" rel="noopener noreferrer">${waIcon(15)}<span>Order on WhatsApp</span></a>`
            : ''
        }
        ${socials}
      </div>
      ${cols ? `<div class="foot__cols">${cols}</div>` : ''}
    </div>
    <div class="foot__bottom">
      <p class="foot__legal">© ${year} ${esc(vm.name)}. All rights reserved.</p>
      <p class="foot__meta">Prices in ${esc(vm.currency)} · Storefront by Anaxx Commerce</p>
    </div>
  </div>
</footer>`;
}

export function previewBar(vm: ViewModel): string {
  if (!vm.preview) return '';
  return `<div class="previewbar" role="status">
  <span class="previewbar__dot" aria-hidden="true"></span>
  <span>Preview · <strong>${esc(vm.slug)}</strong> · ${esc(vm.tier)} · ${
    vm.whatsapp.number ? 'live data' : 'no WhatsApp number'
  }${vm.status !== 'live' ? ` · store is ${esc(vm.status)}` : ''}</span>
</div>`;
}

/** Quick view shell. Filled by the client; empty for no-JS, where it never opens. */
export function quickViewShell(): string {
  return `<dialog class="qv" id="quick-view" aria-labelledby="qv-title">
  <div class="qv__panel">
    <button class="qv__close" type="button" id="qv-close" aria-label="Close quick view">&times;</button>
    <div class="qv__media" id="qv-media"></div>
    <div class="qv__body">
      <p class="card__cat" id="qv-cat"></p>
      <h2 class="qv__title" id="qv-title"></h2>
      <p class="qv__price" id="qv-price"></p>
      <p class="qv__desc" id="qv-desc"></p>
      <div class="qv__buy">
        <div class="qv__qty" role="group" aria-label="Quantity">
          <button class="qv__step" type="button" data-qv-step="-1" aria-label="Decrease quantity">&minus;</button>
          <span class="qv__count" id="qv-count" aria-live="polite">1</span>
          <button class="qv__step" type="button" data-qv-step="1" aria-label="Increase quantity">+</button>
        </div>
        <button class="btn btn--solid qv__add" type="button" id="qv-add" data-add="" hidden disabled>Add to cart</button>
      </div>
      <a class="btn btn--solid btn--lg qv__cta" id="qv-cta" href="#" target="_blank" rel="noopener noreferrer">${waIcon(
        16
      )}<span>Order on WhatsApp</span></a>
      <p class="qv__oos" id="qv-oos" hidden></p>
      <div class="qv__related" id="qv-related" hidden>
        <p class="eyebrow">Also in this category</p>
        <ul class="qv__rel-list" id="qv-rel-list"></ul>
      </div>
    </div>
  </div>
</dialog>`;
}

/** What the client needs for quick view / related products. No private data. */
export function clientData(vm: ViewModel): string {
  if (!vm.features.quickView) return '';
  const rows = vm.products.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    price: p.priced ? p.price : null,
    priceLabel: p.priceLabel,
    priceWasLabel: p.priceWasLabel,
    description: p.description ? p.description.slice(0, 480) : '',
    image: p.image,
    order: p.orderUrl,
    outOfStock: p.outOfStock,
    // A product whose required options are unanswered cannot be added from
    // quick view: it has no picker there, so the card sends the buyer to the
    // product page instead of adding a line with no selections.
    needsPick: p.variants.some((g) => g.required),
  }));
  return jsonIsland(rows);
}

function pageShell(vm: ViewModel, main: string): string {
  return `${header(vm)}<main id="main">${main}</main>${bands(vm)}${footer(vm)}${
    vm.features.quickView ? quickViewShell() : ''
  }${clientData(vm)}`;
}

export function storeBody(vm: ViewModel): string {
  // Growth stores: one page per job. Starter stores: exactly the single page
  // they shipped before these routes existed (vm.page is always null there).
  if (vm.nav.pages) {
    // Every growth page carries the (hidden) cart shell: app.js binds the whole
    // cart module — badges, add buttons, the wa.me composition — off this node,
    // so a page without it would have dead "add" buttons.
    if (vm.page === 'shop')
      return pageShell(vm, `${pageHead('Shop', 'The full catalogue', vm.nav.home, `Back to ${vm.name}`, true)}${collection(vm)}${cartSection(vm)}`);
    if (vm.page === 'categories')
      return pageShell(vm, `${pageHead('Categories', 'Browse', vm.nav.home, `Back to ${vm.name}`, true)}${categoryIndexSection(vm)}${cartSection(vm)}`);
    if (vm.page === 'category') return pageShell(vm, `${categoryPage(vm)}${cartSection(vm)}`);
    // Cart: one heading, one way back, the order. No marketing, no contact
    // band, no page head duplicating the cart's own title.
    if (vm.page === 'cart') return pageShell(vm, cartSection(vm, true));
    // About exists only because the owner wrote it; contact always has the
    // store's WhatsApp number as its real content.
    if (vm.page === 'about') return pageShell(vm, aboutPage(vm));
    if (vm.page === 'contact')
      return pageShell(
        vm,
        `${pageHead('Contact', 'Reach the store', vm.nav.home, `Back to ${vm.name}`, true)}${contactBand(vm)}${cartSection(vm)}`
      );
    // Landing: hero, a few highlights, and doors into the real pages.
    return pageShell(vm, `${hero(vm)}${ticker(vm)}${assurance(vm)}${featuredSection(vm)}${reviewsSection(vm)}${contactBand(vm)}${cartSection(vm)}`);
  }
  // Starter still renders its single page by default, but its supporting
  // routes resolve too: a shared product link, /shop and /cart must not dead-end
  // in a redirect. They reuse the same sections as the single page.
  if (vm.page === 'shop')
    return pageShell(
      vm,
      `${pageHead('Shop', 'The collection', vm.nav.home, `Back to ${vm.name}`)}${collection(vm)}${cartSection(vm)}`
    );
  if (vm.page === 'cart') return pageShell(vm, cartSection(vm, true));
  // Starter home: the compact single page. Story band and its "shop the
  // collection" close are gone; the collection is the page.
  return `${header(vm)}<main id="main">${hero(vm)}${ticker(vm)}${assurance(vm)}${categoriesSection(vm)}${collection(vm)}${reviewsSection(vm)}${cartSection(
    vm
  )}${contactBand(vm)}</main>${bands(vm)}${footer(vm)}${vm.features.quickView ? quickViewShell() : ''}${clientData(vm)}`;
}

/** The catalogue alone, for `?partial=catalog`. */
export function catalogPartial(vm: ViewModel): string {
  return collection(vm);
}

/* ── cart ─────────────────────────────────────────────────────────────── */

/**
 * Cart shell. Empty and inert on the server: the list, the total and the
 * checkout href are all filled by app.js from localStorage. A no-JS visitor
 * sees the empty state and the WhatsApp buttons on each card instead, which
 * still work.
 */
export function cartSection(vm: ViewModel, standalone = false): string {
  if (!vm.features.cart) return '';
  return `<section class="section cart${standalone ? ' cart--page' : ''}" id="cart"${
    standalone ? '' : ' hidden'
  } aria-labelledby="cart-title" data-slug="${esc(
    vm.slug
  )}" data-store="${esc(vm.name)}" data-number="${esc(vm.whatsapp.number || '')}" data-currency="${esc(
    vm.currency
  )}" data-price-unit="${esc(vm.priceUnit)}" data-base="${esc(storePath(vm.slug))}" data-preview="${vm.preview ? '1' : ''}">
  <div class="wrap">
    ${
      standalone
        ? `<p class="cart__back"><a class="cart__back-link" href="${attrUrl(
            vm.nav.shop
          )}">&larr; Continue shopping</a></p>
    <h1 class="sec-title sec-title--sm cart__title" id="cart-title">Your cart</h1>`
        : `<h2 class="sec-title sec-title--sm cart__title" id="cart-title">Your cart</h2>`
    }
    <div class="cart__empty" data-cart-empty>
      <p class="cart__empty-t">Your cart is empty</p>
      <p class="cart__empty-d">Browse ${esc(vm.name)} and add what you want here.</p>
      <a class="btn btn--ghost" href="${attrUrl(vm.nav.shop)}">Browse the collection</a>
    </div>
    <div class="cart__panel" data-cart-panel hidden>
      <ul class="cart__list" data-cart-list></ul>
      <div class="cart__foot">
        <p class="cart__sum" data-cart-sum><span>Total</span> <strong data-cart-total></strong></p>
        <p class="cart__note" data-cart-note hidden></p>
        <a class="btn btn--solid btn--lg cart__checkout" data-cart-checkout href="#" target="_blank" rel="noopener noreferrer">${waIcon(
          16
        )}<span>Order on WhatsApp</span></a>
        <button class="btn btn--ghost cart__clear" type="button" data-cart-clear>Empty cart</button>
        <p class="cart__warn" data-cart-warn hidden></p>
      </div>
    </div>
  </div>
</section>`;
}

/* ── product detail ───────────────────────────────────────────────────── */

/**
 * Option picker for a product that has variation groups.
 *
 * Rendered only when normaliseVariants() returned at least one group, so a
 * product without variations emits not one byte of new markup. The prices are
 * written by the client (it already holds the store's currency and price unit);
 * the server ships the deltas as data attributes and the labels as text, so the
 * picker is readable and usable even before that script runs.
 */
function variantPicker(p: ProductView, vm: ViewModel): string {
  if (!p.variants.length) return '';
  const groups = p.variants
    .map((g) => {
      const opts = g.options
        .map((o) => {
          const off = o.available === false;
          return `<li><button class="pd__opt${off ? ' is-off' : ''}" type="button" data-vopt data-label="${esc(
            o.label
          )}" data-delta="${o.priceDelta}" aria-pressed="false"${
            off ? ' disabled aria-disabled="true"' : ''
          }>${esc(o.label)}${off ? '<span class="pd__opt-note">Unavailable</span>' : ''}</button></li>`;
        })
        .join('');
      return `<fieldset class="pd__opts-group" data-vgroup data-gid="${esc(
        g.id
      )}" data-gname="${esc(g.name)}" data-required="${g.required ? '1' : '0'}">
          <legend class="pd__opts-legend">${esc(g.name)}${
            g.required ? '' : '<span class="pd__opts-flag">Optional</span>'
          }</legend>
          <ul class="pd__opts-list">${opts}</ul>
        </fieldset>`;
    })
    .join('');
  const needsPick = p.variants.some((g) => g.required);
  return `<div class="pd__opts" data-variants data-pid="${esc(p.id)}" data-currency="${esc(
    vm.currency
  )}" data-unit="${esc(vm.priceUnit)}" data-base-price="${p.priced ? p.price : ''}" data-priced="${
    p.priced ? '1' : '0'
  }" data-base-label="${esc(p.priceLabel)}"${
    needsPick ? ' data-needs-pick="1"' : ''
  }>${groups}</div>`;
}

function detailPrice(p: ProductView, vm: ViewModel): string {
  if (p.priced) {
    return `<p class="pd__price"><span class="pd__now" data-pd-price>${esc(p.priceLabel)}</span>${
      p.priceWasLabel ? `<s class="pd__was">${esc(p.priceWasLabel)}</s>` : ''
    }${p.discount ? `<span class="badge">−${p.discount}%</span>` : ''}</p>`;
  }
  // No price on the row: never render a zero. Offer the enquiry instead.
  return `<div class="pd__ask">
      <p class="pd__ask-price">${esc(CONTACT_FOR_PRICE)}</p>
      <p class="pd__ask-note">This piece has no published price. Send a message and ${esc(
        vm.name
      )} will quote you.</p>
    </div>`;
}

/**
 * Photos for a product page.
 *
 * The multi-photo gallery is an opt-in of the Wig Growth master: a document
 * only carries data-wig="master" + data-tier="growth" when that store's own
 * theme names the master template, so hasGallery() is false on every starter
 * document, every skincare document and every wig store that has not opted in.
 * Those pages keep their exact previous markup: one pd__img, no wrapper, no
 * thumbs, not a byte of difference.
 *
 * A product with only image_url loads as images.length === 1 (gallery() seeds
 * the array from image_url), so it also renders exactly as before.
 */
function hasGallery(vm: ViewModel, p: ProductView): boolean {
  if (!(vm.theme.wigMaster === true && vm.tier === 'growth')) return false;
  return Array.isArray(p.images) && p.images.length > 1;
}

function productThumbs(p: ProductView): string {
  const shots = p.images.slice(0, 5);
  const items = shots
    .map((src, i) => {
      const on = i === 0;
      return `<li><button class="pd__thumb${on ? ' is-active' : ''}" type="button" data-pdimg="${attrUrl(
        src
      )}"${on ? ' aria-current="true"' : ''} aria-label="Show photo ${i + 1} of ${
        shots.length
      }"><img src="${attrUrl(src)}" alt="" width="120" height="160" loading="lazy" decoding="async"></button></li>`;
    })
    .join('');
  return `<ul class="pd__thumbs" aria-label="Photos of ${esc(p.name)}">${items}</ul></div>`;
}

export function productBody(vm: ViewModel, p: ProductView): string {
  // Growth product pages return to the shop page; starter keeps its anchor.
  const back = vm.nav.pages ? vm.nav.shop : `${vm.href}#collection`;
  return `${header(vm)}
<main id="main">
<section class="section pd" aria-labelledby="pd-title">
  <div class="wrap">
    <nav class="pd__crumbs" aria-label="Breadcrumb">
      <a class="pd__back" href="${attrUrl(back)}">&larr; Back to ${esc(vm.name)}</a>
    </nav>
    <div class="pd__grid">
      ${hasGallery(vm, p) ? '<div class="pd__shots">' : ''}<figure class="pd__media">
        ${
          p.image
            ? `<img class="pd__img" src="${attrUrl(p.image)}" alt="${esc(
                p.alt
              )}" width="900" height="1200" fetchpriority="high" decoding="async">`
            : `<div class="pd__fallback" role="img" aria-label="${esc(
                p.name
              )}, no photo yet"><span>${esc(initials(p.name))}</span></div>`
        }
        ${
          p.outOfStock
            ? '<p class="pd__flag">Sold out</p>'
            : p.lowStock
              ? '<p class="pd__flag pd__flag--low">Low stock</p>'
              : ''
        }
      </figure>${hasGallery(vm, p) ? productThumbs(p) : ''}
      <div class="pd__body">
        <p class="eyebrow pd__cat">${esc(p.category)}</p>
        <h1 class="pd__title" id="pd-title">${esc(p.name)}</h1>
        ${detailPrice(p, vm)}
        <p class="pd__stock${p.outOfStock ? ' is-out' : ''}" data-stock="${p.outOfStock ? 'out' : 'in'}">${esc(
          p.stockLabel
        )}</p>
        ${
          p.description && p.description.trim()
            ? `<div class="pd__desc">${p.description
                .trim()
                .split(/\n{2,}/)
                .map((para) => `<p>${esc(para.trim())}</p>`)
                .join('')}</div>`
            : `<p class="pd__desc pd__desc--empty">No description for this piece yet. Ask ${esc(
                vm.name
              )} on WhatsApp if you want details, sizes or measurements.</p>`
        }
        ${variantPicker(p, vm)}
        <div class="pd__actions">
          ${
            vm.features.cart && !p.outOfStock
              ? `<button class="btn btn--solid btn--lg pd__add" type="button" data-add="${esc(
                  p.id
                )}" data-name="${esc(p.name)}" data-price="${p.priced ? p.price : ''}" data-priced="${
                  p.priced ? '1' : '0'
                }" data-price-label="${esc(p.priceLabel)}"${
                  p.variants.some((g) => g.required)
                    ? ' disabled aria-disabled="true" data-needs-pick'
                    : ''
                }>${p.variants.some((g) => g.required) ? 'Choose options' : 'Add to cart'}</button>`
              : ''
          }
          ${
            p.orderUrl
              ? `<a class="btn btn--wa btn--lg pd__wa" href="${esc(
                  p.orderUrl
                )}" target="_blank" rel="noopener noreferrer">${waIcon(16)}<span>${
                  p.priced ? 'Order on WhatsApp' : 'Ask for the price'
                }</span></a>`
              : `<span class="btn btn--ghost btn--lg is-disabled" aria-disabled="true">${
                  p.outOfStock ? 'Sold out' : 'Ordering unavailable'
                }</span>`
          }
        </div>
        <p class="pd__meta">Category: <a href="${attrUrl(
          back
        )}" data-scroll-cat="${esc(p.category)}">${esc(p.category)}</a></p>
      </div>
    </div>
  </div>
</section>
${
  vm.features.cart && !p.outOfStock
    ? `<div class="pdbuy" id="pdbuy" data-pdbuy hidden>
  <div class="pdbuy__in">
    <p class="pdbuy__price" data-pd-price>${esc(p.priceLabel)}</p>
    <button class="btn btn--solid pdbuy__add" type="button" data-add="${esc(p.id)}" data-name="${esc(
        p.name
      )}" data-price="${p.priced ? p.price : ''}" data-priced="${p.priced ? '1' : '0'}" data-price-label="${esc(
        p.priceLabel
      )}"${
        p.variants.some((g) => g.required) ? ' disabled aria-disabled="true" data-needs-pick' : ''
      } data-pdbuy-add>${p.variants.some((g) => g.required) ? 'Choose options' : 'Add to cart'}</button>
  </div>
</div>`
    : ''
}
${cartSection(vm)}${contactBand(vm)}
</main>
${bands(vm)}${footer(vm)}${clientData(vm)}${''}`;
}


/* ── growth pages ─────────────────────────────────────────────────────── */
/**
 * Shared page header for the growth routes: an eyebrow, an h1, and a way back
 * into the store. Server-rendered, so it works with JS off.
 */
function pageHead(
  title: string,
  note: string,
  backHref: string,
  backLabel: string,
  numbered = false
): string {
  return `<section class="section pagehead"${numbered ? ' data-page-head="1"' : ''}>
  <div class="wrap">
    <nav class="pagehead__crumb" aria-label="Breadcrumb">
      <a class="pd__back" href="${attrUrl(backHref)}">&larr; ${esc(backLabel)}</a>
    </nav>
    <p class="eyebrow">${esc(note)}</p>
    <h1 class="sec-title pagehead__title" id="page-title">${esc(title)}</h1>
  </div>
</section>`;
}

/** About: the store's own copy, and only when it wrote some. */
function aboutPage(vm: ViewModel): string {
  const paras = (vm.about ?? '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p)}</p>`)
    .join('');
  return `${pageHead('About', vm.name, vm.nav.home, `Back to ${vm.name}`, true)}<section class="section" id="about"><div class="wrap"><div class="prose">${paras}</div></div></section>${cartSection(vm)}`;
}

/** Landing highlights: the first few in-stock pieces plus doors to the pages. */
function featuredSection(vm: ViewModel): string {
  if (!vm.featured.length) return '';
  return `<section class="section" id="featured" aria-labelledby="featured-title">
  <div class="wrap">
    <div class="sec-head">
      <div class="sec-head__main">
        <p class="eyebrow">New in</p>
        <h2 class="sec-title" id="featured-title">A few pieces from the collection</h2>
        ${vm.tagline ? `<p class="sec-note">${esc(vm.tagline)}</p>` : ''}
      </div>
      <div class="sec-head__side"><a class="sec-link" href="${attrUrl(vm.nav.shop)}">All ${
        vm.counts.products
      } ${vm.counts.products === 1 ? 'piece' : 'pieces'}</a></div>
    </div>
    <div class="grid">${vm.featured.map((p) => productCard(p, vm)).join('')}</div>
    <div class="pagefoot">
      <a class="btn btn--solid" href="${attrUrl(vm.nav.shop)}">Shop the collection</a>
      ${
        vm.categories.length
          ? `<a class="btn btn--ghost" href="${attrUrl(vm.nav.categories)}">Browse ${
              vm.counts.categories
            } ${vm.counts.categories === 1 ? 'category' : 'categories'}</a>`
          : ''
      }
    </div>
  </div>
</section>`;
}

/** The category index: one tile per category, each its own page. */
function categoryIndexSection(vm: ViewModel): string {
  const cats = vm.categories.filter((c) => c.count > 0);
  if (!cats.length) return `<section class="section"><div class="wrap">${emptyCatalogue(vm)}</div></section>`;
  const tiles = cats
    .map((c) => {
      const shot = vm.products.find((p) => p.category === c.category && p.image);
      return `<a class="catcard" href="${attrUrl(categoryHref(vm.slug, c.slug, vm.nav.pages, vm.preview))}">
      ${
        shot && shot.image
          ? `<img class="catcard__img" src="${attrUrl(shot.image)}" alt="" width="600" height="450" loading="lazy" decoding="async">`
          : '<span class="catcard__img catcard__img--none" aria-hidden="true"></span>'
      }
      <span class="catcard__body"><span class="catcard__name">${esc(
        c.category
      )}</span><span class="catcard__n">${c.count} ${c.count === 1 ? 'piece' : 'pieces'}</span></span>
      <span class="catcard__go" aria-hidden="true">&rarr;</span>
    </a>`;
    })
    .join('');
  return `<section class="section" id="categories" aria-labelledby="cats-title">
  <div class="wrap">
    <div class="sec-head">
      <div class="sec-head__main">
        <p class="eyebrow">Browse</p>
        <h2 class="sec-title" id="cats-title">Shop by category</h2>
      </div>
      <div class="sec-head__side"><a class="sec-link" href="${attrUrl(vm.nav.shop)}">All ${
        vm.counts.products
      } ${vm.counts.products === 1 ? 'piece' : 'pieces'}</a></div>
    </div>
    <div class="catgrid">${tiles}</div>
  </div>
</section>`;
}

/** A single category's products: its own title, its way back, its own grid. */
function categoryPage(vm: ViewModel): string {
  const slug = vm.categorySlug || '';
  const items = vm.products.filter((p) => slugifyCategory(p.category) === slug);
  const title = vm.categoryTitle || 'Category';
  return `${pageHead(title, 'Category', vm.nav.categories, 'All categories')}
<section class="section" id="collection" aria-labelledby="collection-title">
  <div class="wrap">
    <div class="sec-head">
      <div class="sec-head__main">
        <p class="eyebrow">In this category</p>
        <h2 class="sec-title sec-title--sm" id="collection-title">${esc(title)}</h2>
        <p class="sec-note">${items.length} ${items.length === 1 ? 'piece' : 'pieces'} in ${esc(title)}</p>
      </div>
      <div class="sec-head__side">${
        vm.whatsapp.contactUrl
          ? `<a class="sec-link" href="${esc(
              vm.whatsapp.contactUrl
            )}" target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a>`
          : ''
      }</div>
    </div>
    ${
      items.length
        ? `<div class="grid" id="product-grid">${items.map((p) => productCard(p, vm)).join('')}</div>`
        : emptyCatalogue(vm)
    }
  </div>
</section>`;
}
