import { slugifyCategory, type ViewModel, type ProductView } from '../lib/view-model';
import { categoryHref } from '../lib/paths';

const esc = (value: unknown): string =>
  String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const url = (value: string): string => esc(value).replace(/\s/g, '%20');
const wa = (size = 16): string => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.9-6.1c-.3-.2-1.7-.8-2-.9-.3-.1-.5-.2-.7.1-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1a8.2 8.2 0 0 1-2.4-1.5 9 9 0 0 1-1.6-2c-.2-.3 0-.4.1-.6l.6-.7c.1-.2.1-.4 0-.5-.1-.2-.7-1.6-.9-2.1-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.2.2 2 3.1 4.9 4.3 1.7.7 2.4.7 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.2-.3-.3-.6-.4Z"/></svg>`;

function header(vm: ViewModel): string {
  const logo = vm.logoUrl ? `<img src="${url(vm.logoUrl)}" alt="" width="44" height="44">` : '';
  return `<div class="announce"><div class="announce__track"><p class="announce__message">${esc(vm.tagline || 'A considered collection, chosen for you.')}</p></div></div>
<header class="site-header"><div class="site-header__inner">
  <a class="wordmark" href="${url(vm.nav.home)}" aria-label="${esc(vm.name)} home">${logo}<span class="wordmark__text">${esc(vm.name)}<small class="wordmark__accent">THE COLLECTION</small></span></a>
  <nav class="site-nav" aria-label="Main navigation"><ul>
    <li><a href="${url(vm.nav.home)}">Home</a></li><li><a href="${url(vm.nav.shop)}">Shop</a></li>
    ${vm.categories.length ? '<li><a href="' + url(vm.nav.categories) + '">Collections</a></li>' : ''}
    ${vm.nav.about ? '<li><a href="' + url(vm.nav.about) + '">Our story</a></li>' : ''}
    <li><a href="${url(vm.nav.pages ? vm.nav.contact : '#contact')}">Contact</a></li>
  </ul></nav>
  <div class="site-header__actions">
    ${vm.features.cart ? `<a class="cart-btn" href="${url(vm.nav.cart)}" data-cart-open aria-label="Open bag"><span class="sr-only">Bag</span>Bag <span class="cart-count" data-cart-count hidden>0</span></a>` : ''}
    ${vm.whatsapp.contactUrl ? `<a class="btn btn--outline" href="${esc(vm.whatsapp.contactUrl)}" target="_blank" rel="noopener noreferrer">${wa(15)} <span>Enquire</span></a>` : ''}
  </div>
  <button class="navbtn" type="button" data-nav-open aria-controls="navpanel" aria-expanded="false" aria-label="Open menu"><span class="navbtn__bars"></span></button>
</div></header>
<div class="navpanel" id="navpanel" hidden><nav class="mobile-menu mobile-menu__links"><a href="${url(vm.nav.shop)}">Shop</a><a href="${url(vm.nav.categories)}">Collections</a>${vm.nav.about ? '<a href="' + url(vm.nav.about) + '">Our story</a>' : ''}<a href="${url(vm.nav.pages ? vm.nav.contact : '#contact')}">Contact</a></nav></div>`;
}

function hero(vm: ViewModel): string {
  const lines = vm.hero.lines.length ? vm.hero.lines : [vm.name];
  const image = vm.hero.image;
  return `<section class="hero hero--bleed" aria-labelledby="hero-title">
  ${image ? `<div class="hero__media"><img src="${url(image)}" alt="${esc(vm.hero.imageAlt)}" fetchpriority="high"></div>` : ''}
  <div class="hero__veil hero__scrim" aria-hidden="true"></div><div class="container hero__content">
    <p class="eyebrow hero__eyebrow">${esc(vm.name)}</p>
    <h1 class="hero__title" id="hero-title">${lines.slice(0, 2).map((line, i) => `<span class="hero__line${i ? " hero__line-2" : ""}">${esc(line)}</span>`).join(' ')}</h1>
    <p class="hero__support">${esc(vm.hero.lede)}</p>
    <div class="hero__ctas"><a class="btn btn--dark" href="${url(vm.nav.shop)}">Explore the collection</a>${vm.whatsapp.contactUrl ? `<a class="btn btn--ghost" href="${esc(vm.whatsapp.contactUrl)}" target="_blank" rel="noopener noreferrer">Enquire on WhatsApp</a>` : ''}</div>
  </div>
</section>`;
}

function categoryMosaic(vm: ViewModel): string {
  const rows = vm.categories.slice(0, 6).map((cat) => {
    const p = vm.products.find((x) => x.category === cat.category && x.image);
    if (!p?.image) return '';
    return `<a class="c-grid__cell c-tile" href="${url(categoryHref(vm.slug, cat.slug, true, vm.preview))}"><img src="${url(p.image)}" alt="" loading="lazy"><span class="c-tile__shade"></span><span class="c-tile__body"><strong>${esc(cat.category)}</strong><small>${cat.count} pieces</small></span></a>`;
  }).filter(Boolean);
  if (!rows.length) return '';
  return `<section class="section" aria-labelledby="categories-title"><div class="container"><div class="section-head"><p class="eyebrow">Discover</p><h2 id="categories-title">Shop by collection</h2></div><div class="c-grid">${rows.join('')}</div></div></section>`;
}

function card(p: ProductView, vm: ViewModel): string {
  return `<article class="p-card" data-card data-id="${esc(p.id)}" data-cat="${esc(p.category)}" data-price="${p.priced ? p.price : ''}" data-priced="${p.priced ? '1' : '0'}" data-name="${esc(p.name.toLowerCase())}" data-price-label="${esc(p.priceLabel)}" data-stock="${p.outOfStock ? 'out' : 'in'}">
  <div class="p-card__visual"><a class="p-card__media" href="${url(p.href)}">${p.image ? `<img src="${url(p.image)}" alt="${esc(p.alt)}" loading="lazy">` : ''}</a>
  <div class="p-card__badges">${p.outOfStock ? '<span class="badge badge--out">Sold out</span>' : p.discount ? `<span class="badge badge--sale">-${p.discount}%</span>` : ''}</div>
  ${p.image ? `<button class="p-card__quickview" type="button" data-qv="${esc(p.id)}" aria-label="Quick view ${esc(p.name)}">Quick view →</button>` : ''}</div>
  <div class="p-card__body"><p class="p-card__cat">${esc(p.category)}</p><h3 class="p-card__name"><a href="${url(p.href)}">${esc(p.name)}</a></h3>
  <p class="p-card__price"><strong>${esc(p.priceLabel)}</strong>${p.priceWasLabel ? ` <s>${esc(p.priceWasLabel)}</s>` : ''}</p>
  <p class="p-card__stock">${esc(p.stockLabel)}</p>
  <button class="p-card__quick" type="button" data-add="${esc(p.id)}" data-name="${esc(p.name)}" data-price="${p.priced ? p.price : ''}" data-priced="${p.priced ? '1' : '0'}" data-price-label="${esc(p.priceLabel)}" ${p.outOfStock || !vm.features.cart ? 'disabled' : ''}>Add to bag</button>
  ${p.orderUrl ? `<a class="p-card__wa" href="${esc(p.orderUrl)}" target="_blank" rel="noopener noreferrer">${wa(14)} Ask on WhatsApp</a>` : ''}</div></article>`;
}
function productGrid(vm: ViewModel, products: ProductView[], title: string, id: string): string {
  return `<section class="section picks" id="${id}"><div class="container"><div class="section-head"><div><p class="eyebrow">A curated edit</p><h2>${esc(title)}</h2></div><a class="link-underline" href="${url(vm.nav.shop)}">View all</a></div><div class="p-grid">${products.map((p) => card(p, vm)).join('')}</div></div></section>`;
}

function masterToolbar(vm: ViewModel): string {
  const chips = [
    `<button type="button" class="chip is-on" data-filter="all" aria-pressed="true">All <span>${vm.counts.products}</span></button>`,
    ...vm.categories.map((cat) => `<button type="button" class="chip" data-filter="${esc(cat.category)}" aria-pressed="false">${esc(cat.category)} <span>${cat.count}</span></button>`),
  ].join('');
  return `<div class="growth-filters">
    <label class="sr-only" for="search">Search the collection</label>
    <input id="search" type="search" data-search placeholder="Search pieces or collections" autocomplete="off">
    <div class="growth-shopbar"><div class="chips" role="group" aria-label="Filter by collection">${chips}</div>
      <label class="shop__sort">Sort <select id="sort"><option value="featured">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="name">Name A to Z</option></select></label>
    </div>
    <button class="growth-filter-reset" type="button" data-clear-filters>Clear filters</button>
    <p id="grid-status" role="status" aria-live="polite">Showing all ${vm.counts.products} pieces</p>
  </div>`;
}

function ticker(vm: ViewModel): string {
  const facts = [vm.whatsapp.contactUrl ? 'Personal service, one message away' : 'Explore the collection', 'Thoughtfully selected pieces', `${vm.counts.products} pieces available`, `Prices in ${vm.currency}`];
  return `<div class="marquee" aria-label="Store highlights"><ul>${[...facts, ...facts].map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
}

function story(vm: ViewModel): string {
  const image = vm.hero.image || vm.products.find((p) => p.image)?.image;
  const about = vm.about || vm.tagline || `Discover the collection at ${vm.name}, thoughtfully selected and ready to order.`;
  return `<section class="story container"><div class="story__media">${image ? `<img src="${url(image)}" alt="${esc(vm.name)} collection" loading="lazy">` : ''}</div><div class="copy"><p class="eyebrow">The story</p><h2>Designed to feel like you.</h2><p>${esc(about)}</p><a class="link-underline" href="${url(vm.nav.shop)}">Discover the collection</a></div></section>`;
}

function footer(vm: ViewModel): string {
  return `<footer class="site-footer"><div class="container footer-layout"><div class="footer-brand"><h2>${esc(vm.name)}</h2><p>${esc(vm.tagline || 'A considered collection, chosen for you.')}</p></div><div class="footer-links"><strong>Explore</strong><a href="${url(vm.nav.shop)}">Shop all</a><a href="${url(vm.nav.categories)}">Collections</a>${vm.nav.about ? `<a href="${url(vm.nav.about)}">Our story</a>` : ''}</div><div class="footer-links"><strong>Connect</strong>${vm.whatsapp.contactUrl ? `<a href="${esc(vm.whatsapp.contactUrl)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}${vm.socials.map(s => `<a href="${esc(s.href)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a>`).join('')}</div></div><div class="container site-footer__bottom">© ${new Date().getFullYear()} ${esc(vm.name)}</div></footer>`;
}

export function wigMasterHome(vm: ViewModel): string {
  const picks = vm.featured.length ? vm.featured : vm.products.slice(0, 6);
  const contact = vm.whatsapp.contactUrl ? `<section class="section home-note" id="contact"><div class="container"><p class="eyebrow">Personal service</p><h2>Find your perfect look.</h2><p>Have a question about a piece? Speak directly with ${esc(vm.name)} and get help choosing.</p><a class="btn btn--dark" href="${esc(vm.whatsapp.contactUrl)}" target="_blank" rel="noopener noreferrer">${wa(16)} Chat on WhatsApp</a></div></section>` : '';
  return `${header(vm)}<main id="main">${hero(vm)}${ticker(vm)}${categoryMosaic(vm)}${productGrid(vm, picks, 'The latest edit', 'featured')}${story(vm)}${contact}</main>${footer(vm)}<nav class="mobile-dock" aria-label="Quick navigation"><a href="${url(vm.nav.shop)}">Shop</a><a href="${url(vm.nav.categories)}">Collections</a>${vm.features.cart ? `<a href="${url(vm.nav.cart)}" data-cart-open>Bag <span data-cart-count hidden>0</span></a>` : ''}${vm.whatsapp.contactUrl ? `<a href="${esc(vm.whatsapp.contactUrl)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}</nav>`;
}

export function wigMasterPage(vm: ViewModel): string {
  let content = '';
  if (vm.page === 'category') {
    const list = vm.products.filter((p) => slugifyCategory(p.category) === vm.categorySlug);
    content = `<section class="section shop container"><div class="section-head"><p class="eyebrow">The collection</p><h1>${esc(vm.categoryTitle || 'Collection')}</h1><p>${list.length} ${list.length === 1 ? 'piece' : 'pieces'} in this collection.</p></div><div class="p-grid">${list.map((p) => card(p, vm)).join('')}</div></section>`;
  } else if (vm.page === 'shop') {
    content = `<section class="section shop container"><div class="section-head"><p class="eyebrow">The complete edit</p><h1>Shop the collection</h1><p>Explore every piece from ${esc(vm.name)}.</p></div>${masterToolbar(vm)}<div class="p-grid" id="product-grid">${vm.products.map((p) => card(p, vm)).join('')}<div class="nores" id="no-results" hidden>No pieces match these filters.</div></div></section>`;
  } else if (vm.page === 'categories') {
    content = `<section class="section container"><div class="section-head"><p class="eyebrow">Browse</p><h1>Our collections</h1></div>${categoryMosaic(vm)}</section>`;
  } else if (vm.page === 'about') {
    content = story(vm);
  } else if (vm.page === 'cart') {
    content = '<!--WIG_CART_SLOT-->';
  } else if (vm.page === 'contact') {
    content = `<section class="section home-note container"><p class="eyebrow">Get in touch</p><h1>We would love to hear from you.</h1><p>Speak directly with ${esc(vm.name)} about the collection, availability and orders.</p>${vm.whatsapp.contactUrl ? `<a class="btn btn--dark" href="${esc(vm.whatsapp.contactUrl)}" target="_blank" rel="noopener noreferrer">${wa(16)} Chat on WhatsApp</a>` : ''}</section>`;
  }
  return `${header(vm)}<main id="main">${content}</main>${footer(vm)}<nav class="mobile-dock" aria-label="Quick navigation"><a href="${url(vm.nav.shop)}">Shop</a><a href="${url(vm.nav.categories)}">Collections</a><a href="${url(vm.nav.cart)}" data-cart-open>Bag <span data-cart-count hidden>0</span></a>${vm.whatsapp.contactUrl ? `<a href="${esc(vm.whatsapp.contactUrl)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}</nav>`;
}
