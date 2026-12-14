/**
 * Mobile menu regression: a touch tap on the header hamburger must open the
 * panel, on a store with pieces and on a store with none.
 *
 * These run the real markup and the real client bundle in jsdom, so the wiring
 * between [data-nav-open] and #navpanel is covered without a browser. The last
 * block covers how that bundle reaches the device: the client used to sit at
 * one fixed, `immutable`-cached URL, so a phone that had visited before a
 * deploy kept the old bundle and the new hamburger never got its handler. That
 * is the defect the owner reported from Chrome Android, and the bundle name now
 * carries its content hash so it cannot happen again.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { JSDOM } from 'jsdom';
import type { DOMWindow } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { buildViewModel } from '../src/lib/view-model';
import { storeBody } from '../src/render/markup';
import { documentShell } from '../src/render/document';
import { CLIENT_SCRIPT } from '../src/render/asset-manifest.generated';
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

function page(products: Product[]) {
  const v = buildViewModel(store(), products, { resolution: res() });
  return documentShell({
    seo: {
      title: v.name,
      description: 'test',
      canonical: 'https://anaxx-storefront-preview.pages.dev/s/labubu-starter',
      image: null,
      robots: 'index,follow',
    },
    theme: null,
    body: storeBody(v),
  });
}

/** The shipped client bundle, built from src on the fly so it can never drift. */
const CLIENT = buildSync({
  entryPoints: [root('src/client/app.js')],
  bundle: true,
  format: 'iife',
  target: 'es2019',
  write: false,
  logLevel: 'silent',
}).outputFiles[0].text;

async function mount(products: Product[]) {
  const html = page(products).replace(/<script defer src="[^"]*"><\/script>/, '');
  const dom = new JSDOM(html, {
    url: 'https://anaxx-storefront-preview.pages.dev/s/labubu-starter',
    runScripts: 'dangerously',
  });
  const { window } = dom;
  const d = window.document;

  // The few platform APIs the bundle touches that jsdom does not implement.
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  // jsdom does no layout, so offsetParent is always null and the panel's focus
  // trap would find nothing. A real browser reports the positioned ancestor.
  Object.defineProperty(window.HTMLElement.prototype, 'offsetParent', {
    configurable: true,
    get(this: HTMLElement) {
      return this.parentElement ?? d.body;
    },
  });

  const s = d.createElement('script');
  s.textContent = CLIENT;
  d.body.appendChild(s);
  // jsdom is still parsing when the bundle executes, so boot() waits for
  // DOMContentLoaded exactly like it does in a browser.
  await new Promise((r) => setTimeout(r, 60));
  return window;
}

/** What Chrome Android does for a finger: touchstart, touchend, then click. */
function tap(el: Element) {
  const win = el.ownerDocument.defaultView!;
  for (const type of ['touchstart', 'touchend']) {
    const ev = new win.Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'touches', { value: type === 'touchstart' ? [{}] : [] });
    el.dispatchEvent(ev);
  }
  el.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
}

function state(win: Window | DOMWindow) {
  const doc = win.document;
  const panel = doc.getElementById('navpanel')!;
  const btn = doc.querySelector('[data-nav-open]')!;
  return {
    open: !panel.hasAttribute('hidden'),
    expanded: btn.getAttribute('aria-expanded'),
    bodyLocked: doc.body.classList.contains('nav-open'),
  };
}

describe('mobile menu opens on a touch tap', () => {
  it('opens on a store with pieces', async () => {
    const win = await mount([product(), product({ id: 'p-2', name: 'Closure' })]);
    expect(state(win).open).toBe(false);
    tap(win.document.querySelector('[data-nav-open]')!);
    expect(state(win)).toEqual({ open: true, expanded: 'true', bodyLocked: true });
  });

  it('opens on a store with zero products', async () => {
    const win = await mount([]);
    expect(win.document.body.textContent).toMatch(/Nothing published yet/i);
    tap(win.document.querySelector('[data-nav-open]')!);
    expect(state(win)).toEqual({ open: true, expanded: 'true', bodyLocked: true });
  });

  it('closes on Escape and on a menu link tap', async () => {
    const win = await mount([]);
    tap(win.document.querySelector('[data-nav-open]')!);
    expect(state(win).open).toBe(true);

    // In a browser the panel moves focus into itself, so Escape lands there.
    const target = win.document.activeElement ?? win.document.getElementById('navpanel')!;
    target.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(state(win).open).toBe(false);

    tap(win.document.querySelector('[data-nav-open]')!);
    expect(state(win).open).toBe(true);
    const link = win.document.querySelector('.navpanel__nav a')!;
    link.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(state(win).open).toBe(false);
  });
});

describe('the client bundle reaches the device', () => {
  it('the served page points at a content-addressed bundle', () => {
    const html = page([]);
    expect(CLIENT_SCRIPT).toMatch(/^\/assets\/app\.[0-9a-f]{8,}\.js$/);
    expect(html).toContain(`<script defer src="${CLIENT_SCRIPT}"></script>`);
    // A fixed, unversioned URL is what let a year-long `immutable` cache pin an
    // old bundle on a real phone after the menu shipped.
    expect(html).not.toContain('src="/assets/app.js"');
  });

  it('only the content-addressed name may be cached immutably', async () => {
    const { headersFor } = await import('../src/render/headers.mjs');
    const text = String(headersFor({ clientFile: 'app.deadbeef1234.js' }));
    const alias = text.slice(text.indexOf('/assets/app.js'), text.indexOf('/assets/app.deadbeef1234.js'));
    expect(alias).toContain('must-revalidate');
    expect(alias).not.toContain('immutable');
    expect(text.slice(text.indexOf('/assets/app.deadbeef1234.js'))).toContain('immutable');
    // Pages concatenates Cache-Control across matching rules, so a wildcard over
    // the bundle folder would re-apply immutable to the alias.
    expect(text).not.toContain('/assets/' + '*');
  });
});
