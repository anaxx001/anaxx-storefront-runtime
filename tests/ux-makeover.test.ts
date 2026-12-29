/**
 * v9 makeover contract: sticky buy bar, toast live region, no-results recovery,
 * card price hierarchy and out-of-stock non-addability.
 *
 * These render through the real ViewModel and the real markup, same as the
 * price-honesty suite, so a regression in the markup or in the view model fails
 * here rather than in the browser.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildViewModel } from '../src/lib/view-model';
import { productBody, productCard, collection } from '../src/render/markup';
import type { Product, Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

function store(over: Partial<Store> = {}): Store {
  return {
    id: 'st-1',
    name: 'Velora Hair',
    slug: 'velora-hair',
    tagline: 'Bundles, wigs, closures',
    logo_url: null,
    theme: null,
    currency: 'NGN',
    whatsapp_number: '2348140458027',
    status: 'live',
    tier: 'growth',
    ...over,
  };
}

function product(over: Partial<Product> = {}): Product {
  return {
    id: 'v-1',
    name: 'Bone Straight 30"',
    description: 'A bundle.',
    price: 28500000,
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

function res(preview = false): Resolution {
  return {
    slug: 'velora-hair',
    source: 'path',
    preview,
    tierOverride: null,
    host: 'anaxx-storefront-preview.pages.dev',
    malformed: false,
    reason: null,
  };
}

function vm(s: Store, products: Product[], preview = false) {
  return buildViewModel(s, products, { resolution: res(preview) });
}

const read = (rel: string) =>
  readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');

describe('sticky buy bar (product detail, mobile)', () => {
  it('renders hidden, with the price and the same add hook as the inline button', () => {
    const v = vm(store(), [product()]);
    const p = v.products[0];
    const html = productBody(v, p);
    expect(html).toContain('data-pdbuy');
    expect(html).toContain('id="pdbuy"');
    expect(html).toMatch(/data-pdbuy hidden/);
    expect(html).toContain('pdbuy__price');
    expect(html).toContain(p.priceLabel);
    // same data-add contract the cart delegate listens for
    expect(html).toContain(`data-add="${p.id}"`);
    expect(html).toContain('data-pdbuy-add');
    expect(html).toContain(`data-price="${p.price}"`);
  });

  it('is never rendered for an out-of-stock piece', () => {
    const v = vm(store(), [product({ stock_status: 'out_of_stock' })]);
    const html = productBody(v, v.products[0]);
    expect(html).not.toContain('data-pdbuy');
    expect(html).not.toContain('data-add=');
    expect(html).toContain('Sold out');
  });

  it('is gated on the view model cart feature, not on a tier guess', () => {
    const v = vm(store(), [product()]);
    if (v.features.cart) {
      expect(productBody(v, v.products[0])).toContain('data-pdbuy');
    } else {
      expect(productBody(v, v.products[0])).not.toContain('data-pdbuy');
    }
    const noCart = { ...v, features: { ...v.features, cart: false } };
    expect(productBody(noCart, v.products[0])).not.toContain('data-pdbuy');
  });

  it('keeps the honest label for an unpriced piece instead of ₦0', () => {
    const v = vm(store(), [product({ price: null as unknown as number })]);
    const html = productBody(v, v.products[0]);
    expect(html).toContain('Contact for price');
    expect(html).not.toMatch(/₦0(?!\d)/);
  });
});

describe('toast feedback', () => {
  it('the shell carries a polite live region for add-to-cart announcements', () => {
    const shell = read('src/render/document.ts');
    expect(shell).toContain('data-toast');
    expect(shell).toContain('role="status"');
    expect(shell).toContain('aria-live="polite"');
    // it lives outside #app so a partial swap cannot destroy it
    expect(shell.indexOf('data-toast')).toBeGreaterThan(shell.indexOf('<div id="app">'));
  });

  it('the client names the product and the quantity, and announces it', () => {
    const client = read('src/client/app.js');
    expect(client).toContain('function toast(');
    expect(client).toContain('getElementById(\'toast\')');
    // The add path now goes through toastAdd(), which names the product,
    // says whether a quantity grew, and shows the chosen options.
    expect(client).toContain('function toastAdd(');
    expect(client).toContain('name: line.name');
    expect(client).toContain('merged: existed');
    expect(client).toContain('qty,');
  });

  it('the toast is fixed and out of flow, so it can never shift layout', () => {
    const css = read('src/styles/app.css');
    const block = css.slice(css.indexOf('.toast {'), css.indexOf('.toast {') + 700);
    expect(block).toContain('position: fixed');
    expect(block).toContain('pointer-events: none');
    expect(css).toContain('body.has-pdbuy .toast');
  });
});

describe('no-results recovery', () => {
  it('offers a clear-filters action instead of a dead end', () => {
    const v = vm(store(), [product()]);
    const html = collection(v);
    expect(html).toContain('data-clear-filters');
    expect(html).toContain('No pieces match this filter.');
    expect(html).toContain('Clear filters');
    // the client wires it back to "everything"
    const client = read('src/client/app.js');
    expect(client).toContain("querySelector('[data-clear-filters]')");
  });

  it('ships a visible loading note with the skeleton', () => {
    const skel = read('src/render/skeleton.ts');
    expect(skel).toContain('Loading the collection');
    expect(skel).toContain('role="status"');
  });
});

describe('product cards', () => {
  it('marks an out-of-stock piece and gives it no add path at all', () => {
    const v = vm(store(), [product({ stock_status: 'out_of_stock' })]);
    const html = productCard(v.products[0], v);
    expect(html).toContain('Sold out');
    expect(html).toContain('is-out');
    expect(html).not.toContain('data-add=');
  });

  it('strikes the compare-at price the view model actually computes', () => {
    const v = vm(store(), [product({ price_was: 32000000 })]);
    const p = v.products[0];
    expect(p.priceWasLabel).toBeTruthy();
    expect(p.priceWasLabel).toMatch(/^₦[\d,]+$/);
    const html = productCard(p, v);
    expect(html).toContain(`<s class="card__was">${p.priceWasLabel}</s>`);
    expect(html).toContain(p.priceLabel);
    expect(read('src/styles/app.css')).toContain('text-decoration: line-through');
  });

  it('never prints a naira zero for a priced piece', () => {
    const v = vm(store(), [product(), product({ id: 'v-2', name: 'Closure', price: 2850000 })]);
    for (const p of v.products) {
      expect(productCard(p, v)).not.toMatch(/₦0(?!\d)/);
    }
  });
});

describe('tap targets and mobile rhythm', () => {
  it('raises every small control to 44px on touch', () => {
    const css = read('src/styles/app.css');
    const i = css.indexOf('@media (hover: none), (max-width: 640px)');
    expect(i).toBeGreaterThan(-1);
    const block = css.slice(i, i + 600);
    for (const sel of ['.chip', '.card__qv', '.card__wa', '.search__clear']) {
      expect(block).toContain(sel);
    }
    expect(block).toContain('min-height: 44px');
  });

  it('the sticky bar is fixed, safe-area aware and hidden above 860px', () => {
    const css = read('src/styles/app.css');
    const i = css.indexOf('.pdbuy {');
    const block = css.slice(i, i + 900);
    expect(block).toContain('position: fixed');
    expect(block).toContain('bottom: 0');
    expect(block).toContain('env(safe-area-inset-bottom');
    expect(css).toContain('@media (min-width: 860px) {\n  .pdbuy {');
  });
});
