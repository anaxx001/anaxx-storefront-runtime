/**
 * Wig Growth master template — the render path.
 *
 * The approved ANAXX wig master (templates/wig/wig-growth) is a static app; its
 * markup contract is what its own stylesheet targets, so this module reproduces
 * that markup tree class for class and feeds it from the store's own row and
 * products (ViewModel) instead of the sample `data/store.json`.
 *
 * Scoping: only reached when the store's own theme names the master template
 * AND the store resolves to the growth tier (see storeBody in markup.ts and the
 * `data-wig="master"` gate in document.ts). Starter stores never take this path,
 * so their markup is byte-identical to before.
 *
 * Nothing here is sample identity: every string comes from the store row, its
 * products or its categories, and a missing image keeps its section with a
 * designed fallback rather than deleting it.
 */
import { slugifyCategory, type ViewModel, type ProductView } from '../lib/view-model';
import { categoryHref } from '../lib/paths';

const esc = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const url = (value: string): string => esc(value).replace(/\s/g, '%20');

/* ── glyphs ─────────────────────────────────────────────────────────────
   Stroke marks matching the master's own icon language: 20x20 viewBox,
   1.4 stroke, round caps. The Shop dock mark is a wig, not a hanger. */

const stroke = (inner: string, size = 20): string =>
  `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;

const iconMenu = (): string => stroke('<path d="M3 6h14M3 10h14M3 14h9"/>');
const iconClose = (): string => stroke('<path d="M5 5l10 10M15 5L5 15"/>');
const iconSearch = (): string =>
  stroke('<circle cx="9" cy="9" r="5.2"/><path d="M13 13l4 4"/>');
const iconBag = (): string =>
  stroke('<path d="M4.5 6.5h11l-1 10h-9z"/><path d="M7.4 6.5V5a2.6 2.6 0 0 1 5.2 0v1.5"/>');
const iconArrow = (): string => stroke('<path d="M4 10h11M11 6l4 4-4 4"/>', 16);
const iconHome = (): string => stroke('<path d="M3 9.5 10 4l7 5.5"/><path d="M5.5 9v7h9V9"/>', 22);
/* A wig mark: a crown of hair with a face opening, not a clothing hanger. */
const iconWig = (): string =>
  stroke(
    '<path d="M4 12c0-4 2.7-7 6-7s6 3 6 7"/><path d="M4 12v2.5M16 12v2.5"/><path d="M7 9.5c.8-.9 1.8-1.4 3-1.4s2.2.5 3 1.4"/><path d="M7.6 13.4v3M12.4 13.4v3"/>',
    22
  );
const iconGrid = (): string =>
  stroke('<rect x="3.5" y="3.5" width="5.5" height="5.5"/><rect x="11" y="3.5" width="5.5" height="5.5"/><rect x="3.5" y="11" width="5.5" height="5.5"/><rect x="11" y="11" width="5.5" height="5.5"/>', 22);
const iconChat = (): string =>
  stroke('<path d="M3 5.5h14v8H9l-4 3v-3H3z"/>', 22);
const iconWa = (size = 16): string =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.9-6.1c-.3-.2-1.7-.8-2-.9-.3-.1-.5-.2-.7.1-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1a8.2 8.2 0 0 1-2.4-1.5 9 9 0 0 1-1.6-2c-.2-.3 0-.4.1-.6l.6-.7c.1-.2.1-.4 0-.5-.1-.2-.7-1.6-.9-2.1-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.2.2 2 3.1 4.9 4.3 1.7.7 2.4.7 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.2-.3-.3-.6-.4Z"/></svg>`;

/* ── derived store data ──────────────────────────────────────────────── */

/** Split a store name into a display word and a small accent line, as the
 *  master's wordmark does. A one-word name has no accent line. */
function wordmarkParts(name: string): { main: string; accent: string } {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return { main: name.trim(), accent: '' };
  const cut = words.length >= 3 ? 2 : 1;
  return { main: words.slice(0, cut).join(' '), accent: words.slice(cut).join(' ') };
}

/** The announce bar's messages, from the store itself. */
function announceMessages(vm: ViewModel): string[] {
  const out: string[] = [];
  if (vm.whatsapp.contactUrl) out.push('Personal styling advice on WhatsApp');
  if (vm.tagline) out.push(vm.tagline);
  out.push(`${vm.counts.products} pieces across ${vm.counts.categories} collections`);
  return out.slice(0, 2);
}

/** Four factual highlights: no invented USPs, all read from the catalogue. */
function marqueeItems(vm: ViewModel): { label: string; icon: string }[] {
  const items = [
    { label: vm.whatsapp.contactUrl ? 'Order on WhatsApp' : 'Order online', icon: iconWa(14) },
    { label: `${vm.counts.products} ${vm.counts.products === 1 ? 'piece' : 'pieces'} in stock`, icon: iconBag() },
    { label: `${vm.counts.categories} ${vm.counts.categories === 1 ? 'collection' : 'collections'}`, icon: iconGrid() },
    { label: `Prices in ${vm.currency}`, icon: iconArrow() },
  ];
  return items;
}

function heroEyebrow(vm: ViewModel): string {
  const names = vm.categories.slice(0, 3).map((c) => c.category);
  if (names.length) return names.join(' · ');
  return vm.name;
}

/** A designed gradient used wherever a photo is missing, so the section keeps
 *  its shape and its colour instead of collapsing to an empty box. */
function fallbackStyle(vm: ViewModel, shift = 0): string {
  const a = shift % 2 === 0 ? 'var(--beige)' : 'var(--champagne)';
  const b = shift % 2 === 0 ? 'var(--champagne)' : 'var(--beige)';
  return `background:linear-gradient(${135 + shift * 30}deg, ${a} 0%, ${b} 120%);`;
}

/* ── sections ────────────────────────────────────────────────────────── */

export function wigMasterHeader(vm: ViewModel): string {
  const messages = announceMessages(vm);
  const { main, accent } = wordmarkParts(vm.name);
  const logo = vm.logoUrl
    ? `<img src="${url(vm.logoUrl)}" alt="" width="40" height="40">`
    : '';

  const navLinks: Array<{ href: string; label: string; page: string | null }> = [
    { href: vm.nav.home, label: 'Home', page: null },
    { href: vm.nav.shop, label: 'Shop', page: 'shop' },
    { href: vm.nav.categories, label: 'Collections', page: 'categories' },
  ];
  if (vm.nav.about) navLinks.push({ href: vm.nav.about, label: 'About', page: 'about' });
  if (vm.nav.contact) navLinks.push({ href: vm.nav.contact, label: 'Contact', page: 'contact' });

  const nav = navLinks
    .map(
      (l) =>
        `<li><a${vm.page === l.page ? ' aria-current="page" class="is-active"' : ''} href="${url(l.href)}">${esc(l.label)}</a></li>`
    )
    .join('');

  const dropdown = vm.categories.length
    ? `<li class="site-nav__dropdown"><button type="button" class="site-nav__drop-trigger" aria-haspopup="true">Categories</button><div class="site-nav__panel" role="menu">${vm.categories
        .slice(0, 6)
        .map(
          (c) =>
            `<a role="menuitem" href="${url(categoryHref(vm.slug, c.slug, true, vm.preview))}"><span>${esc(c.category)}</span><small>${c.count} ${c.count === 1 ? 'piece' : 'pieces'}</small></a>`
        )
        .join('')}</div></li>`
    : '';

  return `<div class="announce" role="region" aria-label="Store announcements"><div class="announce__track">${messages
    .map((m, i) => `<p class="announce__message${i === 0 ? ' is-active' : ' '}"${i ? ' aria-hidden="true"' : ''}>${esc(m)}</p>`)
    .join('')}</div></div>
<header class="site-header"><div class="site-header__inner">
  <button type="button" class="icon-btn site-header__menu" data-nav-open aria-controls="navpanel" aria-expanded="false" aria-label="Open menu">${iconMenu()}</button>
  <a class="wordmark" aria-label="${esc(vm.name)} — home" href="${url(vm.nav.home)}">${logo}<span class="wordmark__text">${esc(main)}${accent ? `<span class="wordmark__accent">${esc(accent)}</span>` : ''}</span><span class="wordmark__rule" aria-hidden="true"></span></a>
  <nav class="site-nav" aria-label="Primary"><ul>${nav}${dropdown}</ul></nav>
  <div class="site-header__actions">
    <a class="icon-btn" href="${url(vm.nav.shop)}" aria-label="Search products"${vm.features.search ? ' data-search-open' : ''}>${iconSearch()}</a>
    ${vm.features.cart ? `<button type="button" class="icon-btn cart-btn" data-cart-open aria-label="Open shopping bag, 0 items">${iconBag()}<span class="cart-count badge" data-cart-count hidden>0</span></button>` : ''}
  </div>
</div></header>`;
}

/** The mobile menu (button above opens it) and the search sheet. */
export function wigMasterOverlays(vm: ViewModel): string {
  const links = [
    `<li><a href="${url(vm.nav.home)}">Home</a></li>`,
    `<li><a href="${url(vm.nav.shop)}">Shop</a></li>`,
    `<li><a href="${url(vm.nav.categories)}">Collections</a></li>`,
  ];
  if (vm.nav.about) links.push(`<li><a href="${url(vm.nav.about)}">About</a></li>`);
  if (vm.nav.contact) links.push(`<li><a href="${url(vm.nav.contact)}">Contact</a></li>`);
  const cats = vm.categories
    .slice(0, 6)
    .map(
      (c) =>
        `<li><a href="${url(categoryHref(vm.slug, c.slug, true, vm.preview))}">${esc(c.category)}</a></li>`
    )
    .join('');

  return `<div class="mobile-menu" id="navpanel" hidden><div class="mobile-menu__scrim" data-nav-close></div><div class="mobile-menu__panel" role="dialog" aria-modal="true" aria-label="Main menu">
  <div class="mobile-menu__top"><span class="wordmark__text">${esc(vm.name)}</span><button type="button" class="icon-btn" data-nav-close aria-label="Close menu">${iconClose()}</button></div>
  <ul class="mobile-menu__links">${links.join('')}</ul>
  ${cats ? `<ul class="mobile-menu__links mobile-menu__links--sub">${cats}</ul>` : ''}
  <div class="mobile-menu__foot">${vm.whatsapp.contactUrl ? `<a class="btn btn--outline btn--block" href="${esc(vm.whatsapp.contactUrl)}" target="_blank" rel="noopener noreferrer">${iconWa(16)}<span>Enquire on WhatsApp</span></a>` : `<a class="btn btn--outline btn--block" href="${url(vm.nav.shop)}">Shop the collection</a>`}</div>
</div></div>
<div class="search-overlay" hidden><div class="search-overlay__scrim" data-search-close></div><div class="search-overlay__panel" role="dialog" aria-modal="true" aria-label="Search"><form class="search-overlay__form" action="${url(vm.nav.shop)}" method="get" role="search"><label class="visually-hidden" for="site-search">Search the collection</label><input id="site-search" name="q" type="search" placeholder="Search pieces or collections" autocomplete="off"${vm.features.search ? ' data-search' : ''}><button class="btn btn--dark" type="submit">Search</button></form><div class="search-suggest">${vm.categories
    .slice(0, 4)
    .map((c) => `<a href="${url(categoryHref(vm.slug, c.slug, true, vm.preview))}">${esc(c.category)}</a>`)
    .join('')}</div></div></div>`;
}

export function wigMasterHero(vm: ViewModel): string {
  const lines = vm.hero.lines.length ? vm.hero.lines.slice(0, 2) : [vm.name];
  const image = vm.hero.image;
  const media = image
    ? `<div class="hero__media"><img src="${url(image)}" alt="${esc(vm.hero.imageAlt)}" loading="eager" fetchpriority="high"><div class="hero__veil"></div></div>`
    : `<div class="hero__media hero__media--fallback" style="${fallbackStyle(vm)}"><div class="hero__veil"></div></div>`;
  return `<section class="hero is-loaded" aria-labelledby="hero-title">${media}<div class="hero__content container">
  <p class="hero__eyebrow">${esc(heroEyebrow(vm))}</p>
  <h1 class="hero__title" id="hero-title">${lines.map((l) => `<span class="hero__line">${esc(l)}</span>`).join('')}</h1>
  <p class="hero__support">${esc(vm.hero.lede)}</p>
  <div class="hero__ctas"><a class="btn btn--light" href="${url(vm.nav.shop)}">Shop the collection</a>${vm.categories.length ? `<a class="btn btn--ghost" href="${url(vm.nav.categories)}">Collections</a>` : ''}</div>
</div></section>`;
}

export function wigMasterCategories(vm: ViewModel): string {
  if (!vm.categories.length) return '';
  const tiles = vm.categories
    .slice(0, 6)
    .map((c, i) => {
      const withImage = vm.products.find((p) => p.category === c.category && p.image);
      const img = withImage?.image
        ? `<img src="${url(withImage.image)}" alt="" loading="lazy">`
        : `<span class="c-tile__fallback" style="${fallbackStyle(vm, i)}" aria-hidden="true"></span>`;
      return `<div class="reveal is-visible c-grid__cell"><a class="c-tile" href="${url(
        categoryHref(vm.slug, c.slug, true, vm.preview)
      )}">${img}<div class="c-tile__body"><span class="c-tile__name">${esc(c.category)}</span></div></a></div>`;
    })
    .join('');
  return `<section class="container" aria-labelledby="categories-title"><h2 id="categories-title" class="visually-hidden">Browse categories</h2><div class="c-grid">${tiles}</div></section>`;
}

export function wigMasterBenefits(vm: ViewModel): string {
  const items = marqueeItems(vm);
  return `<div class="marquee" role="region" aria-label="Store highlights"><div class="marquee__track"><ul>${items
    .map((i) => `<li>${i.icon}${esc(i.label)}</li>`)
    .join('')}</ul></div></div>`;
}

export function wigMasterCard(p: ProductView, vm: ViewModel, index = 0): string {
  const alt = p.images && p.images.length > 1 ? p.images[1] : null;
  const media = p.image
    ? `<img src="${url(p.image)}" alt="${esc(p.alt)}" loading="lazy">${
        alt ? `<img src="${url(alt)}" alt="" loading="lazy" class="p-card__media-alt">` : ''
      }`
    : `<span class="p-card__fallback" style="${fallbackStyle(vm, index)}" aria-hidden="true"></span>`;
  const badge = p.outOfStock
    ? '<span class="badge badge--out">Sold out</span>'
    : p.discount
      ? '<span class="badge badge--sale">Sale</span>'
      : '';
  return `<div class="reveal is-visible" style="--reveal-delay:${Math.min(index, 6) * 40}ms"><article class="p-card" data-card data-id="${esc(
    p.id
  )}" data-cat="${esc(p.category)}" data-price="${p.priced ? p.price : ''}" data-priced="${
    p.priced ? '1' : '0'
  }" data-name="${esc(p.name.toLowerCase())}" data-price-label="${esc(p.priceLabel)}" data-stock="${
    p.outOfStock ? 'out' : 'in'
  }"><div class="p-card__visual"><a class="p-card__media" href="${url(p.href)}">${media}<div class="p-card__badges">${badge}</div></a>${
    p.image
      ? `<button type="button" class="p-card__quickview" data-qv="${esc(p.id)}" aria-label="Quick view ${esc(p.name)}">Quick view${iconArrow()}</button>`
      : ''
  }</div><div class="p-card__body"><p class="p-card__cat">${esc(p.category)}</p><h3 class="p-card__name"><a href="${url(
    p.href
  )}">${esc(p.name)}</a></h3><div class="p-card__price"><strong>${esc(p.priceLabel)}</strong></div>${
    /* The master stacks the was-price under the current one (18px + 18px on the
       reference). .p-card__price is a flex row, so the was-price has to be a
       sibling below it rather than a child, or it collapses onto one line. */
    p.priceWasLabel ? `<div class="p-card__was"><s>${esc(p.priceWasLabel)}</s></div>` : ''
  }<span class="p-card__stock">${esc(p.stockLabel)}</span>${
    vm.features.cart
      ? `<button type="button" class="p-card__quick" data-add="${esc(p.id)}" data-name="${esc(
          p.name
        )}" data-price="${p.priced ? p.price : ''}" data-priced="${p.priced ? '1' : '0'}" data-price-label="${esc(
          p.priceLabel
        )}" ${p.outOfStock ? 'disabled' : ''}>${p.outOfStock ? 'Sold out' : 'Add to bag'}</button>`
      : `<a class="p-card__quick" href="${url(p.href)}">View piece</a>`
  }</div></article></div>`;
}

export function wigMasterGrid(
  vm: ViewModel,
  products: ProductView[],
  title: string,
  id: string,
  viewAllLink: string,
  viewLabel = 'View all'
): string {
  if (!products.length) return '';
  return `<section class="container picks" aria-labelledby="${esc(id)}-title"><div class="section-head"><h2 id="${esc(
    id
  )}-title">${esc(title)}</h2><a class="link-underline" href="${url(viewAllLink)}">${esc(viewLabel)}</a></div><div class="p-grid">${products
    .map((p, i) => wigMasterCard(p, vm, i))
    .join('')}</div></section>`;
}

/** Promotional split: a product photo beside the store's own copy. */
export function wigMasterPromotion(vm: ViewModel, product: ProductView | null): string {
  const image = product?.image ?? vm.hero.image;
  const copy = vm.about || vm.tagline || `Every piece at ${vm.name} is chosen to be worn.`;
  const short = copy.length > 180 ? `${copy.slice(0, 177).trim()}…` : copy;
  const media = image
    ? `<img src="${url(image)}" alt="${esc(product?.alt ?? vm.name)}" loading="lazy">`
    : `<span class="story__fallback" style="${fallbackStyle(vm, 1)}" aria-hidden="true"></span>`;
  return `<div class="reveal is-visible container"><div class="story split-promo">${media}<div class="copy"><p class="eyebrow">In focus</p><h2>${esc(
    product?.name ?? vm.tagline ?? vm.name
  )}</h2><p>${esc(short)}</p><a class="btn" href="${url(vm.nav.shop)}">Explore the collection</a></div></div></div>`;
}

export function wigMasterNote(vm: ViewModel): string {
  const note = vm.about || vm.tagline;
  return `<div class="container home-note"><h2>${esc(vm.tagline ?? vm.name)}</h2><p>${esc(
    note || `${vm.counts.products} pieces, ready to order.`
  )}</p>${vm.nav.about ? `<a class="link-underline" href="${url(vm.nav.about)}">Our story</a>` : `<a class="link-underline" href="${url(vm.nav.shop)}">Shop the collection</a>`}</div>`;
}

export function wigMasterFooter(vm: ViewModel): string {
  const shopLinks = [
    `<a href="${url(vm.nav.shop)}">Shop</a>`,
    `<a href="${url(vm.nav.categories)}">Collections</a>`,
    vm.nav.about ? `<a href="${url(vm.nav.about)}">About</a>` : '',
    `<a href="${url(vm.nav.contact)}">Contact</a>`,
  ].filter(Boolean);
  // The reference's second column is its policy pages. A database store has no
  // policy row yet, so this column carries what it does have: the WhatsApp order
  // line and the socials. Same column, same link treatment.
  const secondColumn = [
    vm.whatsapp.contactUrl
      ? `<a href="${esc(vm.whatsapp.contactUrl)}" target="_blank" rel="noopener noreferrer">WhatsApp orders</a>`
      : '',
    ...vm.socials.map(
      (s) =>
        `<a href="${esc(s.href)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(s.label)}">${esc(s.label)}</a>`
    ),
  ].filter(Boolean);
  const socials = secondColumn.length
    ? `<div class="footer-links footer-links--social">${secondColumn.join('')}</div>`
    : '';
  return `<footer class="site-footer"><div class="container"><div class="footer-layout"><div class="footer-brand"><h2>${esc(
    vm.name
  )}</h2><p>${esc(vm.tagline || vm.hero.lede)}</p></div><div class="footer-links">${shopLinks.join('')}</div>${socials}</div><div class="site-footer__bottom">© ${new Date().getFullYear()} ${esc(
    vm.name
  )}</div></div></footer>`;
}

export function wigMasterDock(vm: ViewModel): string {
  return `<nav class="mobile-dock" aria-label="Quick navigation"><a href="${url(vm.nav.home)}">${iconHome()}<span>Home</span></a><a href="${url(
    vm.nav.shop
  )}">${iconWig()}<span>Shop</span></a><a href="${url(vm.nav.categories)}">${iconGrid()}<span>Collections</span></a><a href="${url(
    vm.nav.contact
  )}">${iconChat()}<span>Contact</span></a></nav>`;
}

/* ── pages ───────────────────────────────────────────────────────────── */

function shopToolbar(vm: ViewModel): string {
  const chips = [
    `<button type="button" class="chip is-on" data-filter="all" aria-pressed="true">All <span>${vm.counts.products}</span></button>`,
    ...vm.categories.map(
      (c) =>
        `<button type="button" class="chip" data-filter="${esc(c.category)}" aria-pressed="false">${esc(c.category)} <span>${c.count}</span></button>`
    ),
  ].join('');
  return `<div class="shop-bar"><label class="visually-hidden" for="site-search">Search the collection</label><input id="site-search" type="search" data-search placeholder="Search pieces or collections" autocomplete="off">${
    vm.features.sort
      ? `<label class="shop__sort">Sort <select id="sort"><option value="featured">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="name">Name A to Z</option></select></label>`
      : ''
  }</div><div class="chips" role="group" aria-label="Filter by collection">${chips}</div><p id="grid-status" role="status" aria-live="polite" class="visually-hidden">Showing ${vm.counts.products} pieces</p>`;
}

export function wigMasterHome(vm: ViewModel): string {
  // Four is the reference's favourites row; anything beyond it belongs to New
  // arrivals, so the two grids never show the same piece twice.
  const picks = (vm.featured.length ? vm.featured : vm.products).slice(0, 4);
  const newest = vm.products
    .filter((p) => !picks.includes(p))
    .slice(-4)
    .reverse();
  const promoProduct =
    vm.products.find((p) => !p.outOfStock && p.image && !picks.includes(p)) ??
    picks.find((p) => p.image) ??
    null;
  return `${wigMasterHeader(vm)}
<main id="main" tabindex="-1">
${wigMasterOverlays(vm)}
${wigMasterHero(vm)}
${wigMasterCategories(vm)}
${wigMasterBenefits(vm)}
${wigMasterGrid(vm, picks, 'Studio favourites', 'bestsellers', vm.nav.shop)}
${wigMasterPromotion(vm, promoProduct)}
${wigMasterGrid(vm, newest, 'New arrivals', 'new-arrivals', vm.nav.shop, 'View new')}
${wigMasterNote(vm)}
</main>
${wigMasterFooter(vm)}
${wigMasterDock(vm)}`;
}

export function wigMasterPage(vm: ViewModel): string {
  let content = '';
  if (vm.page === 'category') {
    const list = vm.products.filter((p) => slugifyCategory(p.category) === vm.categorySlug);
    content = `<section class="container picks"><div class="section-head"><h1 id="collection-title">${esc(
      vm.categoryTitle || 'Collection'
    )}</h1><a class="link-underline" href="${url(vm.nav.categories)}">All collections</a></div><div class="p-grid" id="product-grid">${list
      .map((p, i) => wigMasterCard(p, vm, i))
      .join('')}<div class="nores" id="no-results" hidden>No pieces match these filters.</div></div></section>`;
  } else if (vm.page === 'shop') {
    content = `<section class="container picks"><div class="section-head"><h1>Shop the collection</h1></div>${shopToolbar(
      vm
    )}<div class="p-grid" id="product-grid">${vm.products
      .map((p, i) => wigMasterCard(p, vm, i))
      .join('')}<div class="nores" id="no-results" hidden>No pieces match these filters.</div></div></section>`;
  } else if (vm.page === 'categories') {
    content = `<section class="container picks"><div class="section-head"><h1>Collections</h1></div></section>${wigMasterCategories(
      vm
    )}`;
  } else if (vm.page === 'about') {
    content = wigMasterPromotion(vm, vm.products.find((p) => p.image) ?? null);
  } else if (vm.page === 'cart') {
    content = '<!--WIG_CART_SLOT-->';
  } else if (vm.page === 'contact') {
    content = `<section class="container home-note"><h1>${esc(vm.name)}</h1><p>${esc(
      vm.whatsapp.number
        ? `Message ${vm.name} on WhatsApp for availability, sizing and orders.`
        : `Reach ${vm.name} for availability and orders.`
    )}</p>${
      vm.whatsapp.contactUrl
        ? `<a class="btn" href="${esc(vm.whatsapp.contactUrl)}" target="_blank" rel="noopener noreferrer">${iconWa(
            16
          )}<span>Chat on WhatsApp</span></a>`
        : ''
    }</section>`;
  }
  return `${wigMasterHeader(vm)}
<main id="main" tabindex="-1">
${wigMasterOverlays(vm)}
${content}
</main>
${wigMasterFooter(vm)}
${wigMasterDock(vm)}`;
}
