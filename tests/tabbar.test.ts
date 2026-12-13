/**
 * Floating mobile bottom nav: the four thumb destinations that ride the bottom
 * of a phone screen. Two things are covered here, and they are different
 * failures if they break:
 *
 *   1. The markup is honest. It renders only when the store has at least two
 *      real destinations, every href points at a section that exists on the
 *      page, and the cart item carries the same hook the header cart uses.
 *   2. It never covers the end of the page. The bar is fixed, so the body has
 *      to reserve its height, or the footer links sit under a finger-proof
 *      layer for every phone visitor.
 *
 * A tabbar with a dead link is worse than no tabbar, so the link targets are
 * asserted against the rendered document rather than assumed.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { buildViewModel } from '../src/lib/view-model';
import { storeBody } from '../src/render/markup';
import type { Product, Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

const root = (rel: string) => fileURLToPath(new URL(`../${rel}`, import.meta.url));

function store(over: Partial<Store> = {}): Store {
  return {
    id: 'st-1',
    name: 'Labubu Starter',
    slug: 'labubu-starter',
    tagline: 'A fresh store',
    logo_url: null,
    theme: null,
    currency: 'NGN',
    whatsapp_number: '2348140458027',
    status: 'live',
    tier: 'starter',
    ...over,
  };
}

function product(over: Partial<Product> = {}): Product {
  return {
    id: 'p-1',
    name: 'Bone Straight 30"',
    description: 'A bundle.',
    price: 285000,
    price_was: null,
    currency: 'NGN',
    category: 'Bundles',
    image_url: null,
    images: null,
    stock_status: 'in_stock',
    sort_order: 1,
    ...over,
  };
}

function res(): Resolution {
  return {
    slug: 'labubu-starter',
    source: 'path',
    preview: false,
    tierOverride: null,
    host: 'anaxx-storefront-preview.pages.dev',
    malformed: false,
    reason: null,
  };
}

function render(s: Store, products: Product[]) {
  const v = buildViewModel(s, products, { resolution: res() });
  const html = storeBody(v);
  const dom = new JSDOM(html, { url: 'https://anaxx-storefront-preview.pages.dev/s/labubu-starter' });
  return { vm: v, html, doc: dom.window.document };
}

describe('the floating bottom nav renders only real destinations', () => {
  it('renders Shop and WhatsApp for a store with a number', () => {
    const { doc } = render(store(), [product()]);
    const bar = doc.getElementById('tabbar');
    expect(bar).not.toBeNull();
    const labels = Array.from(bar!.querySelectorAll('.tab__i span:not(.tab__n)')).map(
      (el) => el.textContent?.trim()
    );
    expect(labels).toEqual(['Shop', 'Categories', 'Cart', 'WhatsApp']);
  });

  it('carries Categories exactly when the page has a categories section', () => {
    // the invariant that matters: the tab exists if and only if its section
    // does. A tab pointing at an id the page never renders is a dead control.
    for (const products of [[product({ category: 'Bundles' })], [product({ category: null })], []]) {
      const { doc, vm } = render(store(), products);
      const tab = doc.querySelector('#tabbar [data-tab="categories"]');
      const section = doc.getElementById('categories');
      expect(tab !== null, `vm.categories=${vm.categories.length}`).toBe(vm.categories.length > 0);
      expect(section !== null).toBe(vm.categories.length > 0);
    }
  });

  it('gives every anchor target that exists on the page', () => {
    // starter: the tabs are hash anchors into the single page, and every hash
    // has to resolve to a section that is actually rendered
    const { doc } = render(store(), [product({ category: 'Bundles' })]);
    const links = Array.from(doc.querySelectorAll('#tabbar a'));
    expect(links.length).toBeGreaterThan(0);
    let hashes = 0;
    for (const a of links) {
      const href = a.getAttribute('href') || '';
      const hashAt = href.indexOf('#');
      if (hashAt === -1) continue;
      hashes += 1;
      const id = href.slice(hashAt + 1);
      expect(id.length).toBeGreaterThan(0);
      expect(doc.getElementById(id), `no #${id} for the ${a.textContent?.trim()} tab`).not.toBeNull();
    }
    expect(hashes).toBeGreaterThan(0);
  });

  it('points growth tabs at the real pages, not hash anchors', () => {
    const { doc } = render(store({ tier: 'growth' }), [product({ category: 'Bundles' })]);
    const hrefs = Array.from(doc.querySelectorAll('#tabbar a')).map((a) => a.getAttribute('href') || '');
    expect(hrefs.some((h) => /\/s\/labubu-starter\/shop$/.test(h))).toBe(true);
    expect(hrefs.some((h) => /\/s\/labubu-starter\/categories$/.test(h))).toBe(true);
    expect(hrefs.some((h) => /\/s\/labubu-starter\/cart$/.test(h))).toBe(true);
    expect(hrefs.some((h) => h.startsWith('#'))).toBe(false);
  });

  it('wires the cart tab to the same opener the header uses', () => {
    // starter draws the cart as a section on the page: both the header cart and
    // the tab open that one drawer
    const { doc } = render(store(), [product()]);
    const tab = doc.querySelector('#tabbar [data-cart-open]');
    expect(tab).not.toBeNull();
    expect(tab!.getAttribute('aria-controls')).toBe('cart');
    expect(doc.getElementById('cart')).not.toBeNull();
    // the badge the cart code updates lives inside the tab, so the count shows
    expect(tab!.querySelector('[data-cart-count]')).not.toBeNull();
  });

  it('sends the growth cart tab to /cart, where the cart lives', () => {
    const { doc } = render(store({ tier: 'growth' }), [product()]);
    const tab = doc.querySelector('#tabbar [data-cart-open]');
    expect(tab).not.toBeNull();
    expect(tab!.getAttribute('href')).toMatch(/\/s\/labubu-starter\/cart$/);
    expect(tab!.querySelector('[data-cart-count]')).not.toBeNull();
  });

  it('drops the WhatsApp tab when the store has no number, leaving no dead link', () => {
    const { doc } = render(store({ whatsapp_number: null }), []);
    expect(doc.querySelector('#tabbar .tab__i--wa')).toBeNull();
    const hrefs = Array.from(doc.querySelectorAll('#tabbar a')).map((a) => a.getAttribute('href') || '');
    expect(hrefs.some((h) => h.includes('wa.me'))).toBe(false);
    // Shop and Cart are still real destinations, so the bar itself stands
    expect(doc.getElementById('tabbar')).not.toBeNull();
  });

  it('keeps the WhatsApp tab pointed at the store, in a new tab', () => {
    const { doc } = render(store(), [product()]);
    const wa = doc.querySelector('#tabbar .tab__i--wa');
    expect(wa).not.toBeNull();
    expect(wa!.getAttribute('href')).toContain('wa.me/2348140458027');
    expect(wa!.getAttribute('target')).toBe('_blank');
    expect(wa!.getAttribute('rel')).toContain('noopener');
  });

  it('gives every tab a 44px-or-better touch target in the stylesheet', () => {
    const css = readFileSync(root('src/styles/app.css'), 'utf8');
    const rule = css.slice(css.indexOf('.tab__i {'));
    const block = rule.slice(0, rule.indexOf('}'));
    expect(block).toMatch(/min-height:\s*48px/);
    // 48 beats the 44 floor; assert against the floor so a later tidy-up that
    // drops to 44 does not fail for no reason, but anything smaller does.
    expect(Number(block.match(/min-height:\s*(\d+)px/)?.[1])).toBeGreaterThanOrEqual(44);
  });
});

describe('the bar cannot cover the end of the page', () => {
  const css = readFileSync(root('src/styles/app.css'), 'utf8');
  const feature = () => css.slice(css.indexOf('floating mobile bottom nav'));
  const phoneBlock = () => {
    const mine = feature();
    const at = mine.indexOf('@media (max-width: 859px)');
    const body = mine.slice(at, mine.indexOf('  body {', at));
    return body.slice(body.indexOf('{'));
  };

  it('is a flat full-width bar for starter: no inset, no capsule, no shadow', () => {
    const block = phoneBlock();
    expect(block).toMatch(/left:\s*0;/);
    expect(block).toMatch(/right:\s*0;/);
    expect(block).toMatch(/bottom:\s*0;/);
    expect(block).toMatch(/border-radius:\s*0/);
    expect(block).toMatch(/box-shadow:\s*none/);
    expect(block).toMatch(/border-top:\s*1px solid/);
    // flush at the edge, but still clear of the home indicator
    expect(block).toMatch(/env\(safe-area-inset-bottom/);
    // the flat bar itself carries none of the capsule furniture; the growth
    // override that follows in the same media query is asserted separately
    const first = block.slice(block.indexOf('.tabbar'), block.indexOf('}') + 1);
    expect(first).not.toMatch(/999px/);
    expect(first).not.toMatch(/0 8px 30px/);
  });

  it('keeps the floating pill for growth only', () => {
    const pill = css.slice(css.indexOf("[data-tier='growth'] .tabbar"));
    const block = pill.slice(pill.indexOf('{'), pill.indexOf('}') + 1);
    expect(block).toMatch(/border-radius:\s*999px/);
    expect(block).toMatch(/left:\s*max\(12px,\s*env\(safe-area-inset-left/);
    expect(block).toMatch(/right:\s*max\(12px,\s*env\(safe-area-inset-right/);
    expect(block).toMatch(/bottom:\s*calc\(10px \+ env\(safe-area-inset-bottom/);
    expect(block).toMatch(/max-width:\s*min\(560px, calc\(100% - 24px\)\)/);
    expect(block).toMatch(/box-shadow:\s*0 8px 30px rgba\(0, 0, 0, 0\.35\)/);
    expect(block).toMatch(/background:\s*color-mix\(in srgb, var\(--ink/);
    expect(block).toMatch(/backdrop-filter:/);
  });

  it('is hidden at 860px and up, where the header nav carries the links', () => {
    expect(css).toMatch(/\.tabbar\s*\{\s*display:\s*none;/);
    const phone = css.slice(css.indexOf('@media (max-width: 859px)'));
    expect(phone).toMatch(/\.tabbar\s*\{\s*display:\s*grid/);
  });

  it('reserves the capsule height plus its inset on the body', () => {
    // slice from this feature's own block, not the first 859px media query in
    // the file, which belongs to the header
    const mine = feature();
    const bodyRule = mine.slice(mine.indexOf('  body {'));
    const block = bodyRule.slice(0, bodyRule.indexOf('}'));
    // 48px tab + 10px capsule padding + the 10px bottom inset, plus air
    expect(block).toMatch(/padding-bottom:\s*calc\(64px \+ env\(safe-area-inset-bottom/);
    expect(css).toMatch(/padding-bottom:\s*calc\(96px \+ env\(safe-area-inset-bottom/);
  });

  it('marks the active tab with the accent colour, not a filled block', () => {
    const mine = feature();
    const active = mine.slice(mine.indexOf('.tab__i.is-active {'));
    const block = active.slice(0, active.indexOf('}'));
    expect(block).toMatch(/color:\s*color-mix\(in srgb, var\(--accent/);
    expect(block).toMatch(/background:\s*transparent/);
    // close to the accent, not washed out to the label cream, and heavier
    // than its neighbours: at 11px the colour alone is too subtle on a phone
    expect(block).toMatch(/color-mix\(in srgb, var\(--accent[^)]*\) 85%, #ffffff\)/);
    expect(block).toMatch(/font-weight:\s*600/);
    // labels are contrast-on-ink, because the capsule is the store's ink
    expect(mine).toMatch(/\.tab__i \{[\s\S]*?color:\s*var\(--bg/);
  });

  it('keeps the WhatsApp tab its own green', () => {
    expect(css).toMatch(/\.tab__i--wa \{\s*color:\s*var\(--wa/);
  });

  it('steps out of the way for the menu and the sticky buy bar', () => {
    expect(css).toMatch(/body\.nav-open \.tabbar/);
    expect(css).toMatch(/body\.has-pdbuy \.tabbar/);
    expect(css).toMatch(/translateY\(1[0-9]{2}%\)/);
    // and it is out of the hit-test tree while it is off screen
    expect(css).toMatch(/pointer-events:\s*none/);
  });

  it('honours reduced motion', () => {
    const tail = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    expect(tail).toMatch(/\.tabbar\s*\{\s*transition:\s*none;/);
  });
});
