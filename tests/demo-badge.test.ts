/**
 * Fictional-demo disclosure.
 *
 * The badge says a storefront is a fictional concept, so it may only appear on
 * stores explicitly designated demos. It used to be unconditional, which put
 * "DEMO STORE - FICTIONAL CONCEPT" on paying, live storefronts. These tests pin
 * the gate (stores.is_demo, then the `demo` theme key), pin that a live store
 * gets nothing, and keep the presentation rules that were already right.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  DEMO_BADGE_CSS,
  DEMO_BADGE_TEXT,
  documentShell,
  errorPage,
  indexPage,
  missingStorePage,
  productNotFoundPage,
  unavailableStorePage,
  type DocumentOptions,
} from '../src/render/document';
import { buildViewModel, isDemoStore } from '../src/lib/view-model';
import { DESIGN_PRESETS, buildTheme, contrast } from '../src/lib/theme';
import type { Product, Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

const css = readFileSync(new URL('../src/styles/app.css', import.meta.url), 'utf8');
const workerSrc = readFileSync(new URL('../src/server/worker.ts', import.meta.url), 'utf8');
const documentSrc = readFileSync(new URL('../src/render/document.ts', import.meta.url), 'utf8');

const resolution: Resolution = {
  slug: 'velora-hair-growth',
  host: 'anaxx-storefront-preview.pages.dev',
  source: 'subdomain',
  preview: false,
  tierOverride: null,
  malformed: false,
  reason: null as unknown as Resolution['reason'],
};

function store(over: Partial<Store> = {}): Store {
  return {
    id: 'st-1',
    name: 'Velora',
    slug: 'velora-hair-growth',
    tagline: 'Hair growth, done properly',
    logo_url: null,
    theme: null,
    currency: 'NGN',
    whatsapp_number: '2348012345678',
    status: 'live',
    tier: 'growth',
    ...over,
  };
}

function product(over: Partial<Product> = {}): Product {
  return {
    id: 'p-1',
    name: 'Rosemary Scalp Oil',
    slug: 'rosemary-scalp-oil',
    category: 'Oils',
    price: 12000,
    price_was: null,
    description: 'Cold pressed.',
    image_url: 'https://cdn.example/oil.jpg',
    in_stock: true,
    sort_order: 1,
    ...over,
  } as Product;
}

function view(over: Partial<Store> = {}, items: Product[] = [product()]) {
  return buildViewModel(store(over), items, { resolution });
}

/** A storefront document, the way the worker builds one. */
function shell(over: Partial<DocumentOptions> = {}): string {
  const vm = view();
  return documentShell({
    seo: {
      title: 'Velora',
      description: 'Hair growth, done properly',
      canonical: 'https://anaxx-storefront-preview.pages.dev/s/velora-hair-growth',
      image: null,
      robots: 'index,follow',
    },
    theme: vm.theme,
    body: '<main id="main"><h1 class="page__title">Velora</h1></main>',
    templates: null,
    status: 'ok',
    preview: false,
    demo: true,
    ...over,
  });
}

function badges(html: string): number {
  return html.split('<aside class="demobadge"').length - 1;
}

function block(cssText: string, selector: string): string {
  let at = -1;
  let from = 0;
  while (at === -1) {
    const i = cssText.indexOf(selector, from);
    if (i === -1) break;
    const rest = cssText.slice(i + selector.length).trimStart();
    if (rest.startsWith('{')) at = i;
    else from = i + selector.length;
  }
  expect(at, `${selector} should exist`).toBeGreaterThan(-1);
  const open = cssText.indexOf('{', at);
  const close = cssText.indexOf('}', open);
  return cssText.slice(open + 1, close);
}

function zIndex(cssText: string, selector: string): number {
  const declarations = block(cssText, selector);
  const at = declarations.indexOf('z-index:');
  if (at === -1) return NaN;
  const digits = declarations.slice(at + 'z-index:'.length).match(/-?[0-9]+/);
  return digits ? Number(digits[0]) : NaN;
}

describe('which stores are demos', () => {
  it('believes stores.is_demo, in both directions', () => {
    expect(isDemoStore(store({ is_demo: true }))).toBe(true);
    expect(isDemoStore(store({ is_demo: false }))).toBe(false);
  });

  it('falls back to the theme key only when there is no boolean', () => {
    expect(isDemoStore(store({ is_demo: null, theme: { demo: true } as never }))).toBe(true);
    expect(isDemoStore(store({ is_demo: null, theme: { demo: false } as never }))).toBe(false);
    expect(isDemoStore(store({ is_demo: null, theme: null }))).toBe(false);
  });

  it('never infers demo status from the name, slug, tier, status or catalogue', () => {
    expect(isDemoStore(store({ slug: 'velora-hair-starter', name: 'Velora Demo', tier: 'starter', status: 'live' }))).toBe(
      false
    );
    expect(isDemoStore(store({ is_demo: null, theme: {} as never }))).toBe(false);
  });

  it('exposes the answer on the view model the shell reads', () => {
    expect(view({ is_demo: true }).demo).toBe(true);
    expect(view({ is_demo: false }).demo).toBe(false);
    expect(view({ is_demo: null, theme: { demo: true } as never }).demo).toBe(true);
    expect(view({ is_demo: null, theme: null }).demo).toBe(false);
  });
});

describe('demo disclosure: only a demo store carries it', () => {
  it('puts one labelled badge on a demo store, with the demo wording', () => {
    const html = shell({ demo: true });
    expect(badges(html)).toBe(1);
    expect(html).toContain('class="demobadge"');
    expect(html).toContain('Demo store');
    expect(html).toContain('Fictional concept');
    expect(DEMO_BADGE_TEXT).toBe('Demo store · Fictional concept');
    expect(html).toContain('<span class="demobadge__text">Demo store <span class="demobadge__sep"');
  });

  it('puts no badge at all on a live store', () => {
    const html = shell({ demo: false });
    expect(badges(html)).toBe(0);
    expect(html).not.toContain('Demo store');
    expect(html).not.toContain('Fictional concept');
    expect(html).not.toContain('data-demo-badge');
  });

  it('follows the store, not the status or the preview mode', () => {
    const statuses: DocumentOptions['status'][] = ['ok', 'error', 'missing', 'unavailable', 'empty'];
    for (const status of statuses) {
      for (const preview of [false, true]) {
        const demoHtml = shell({ status, preview, demo: true, banner: preview ? '<div class="pvbar">preview</div>' : '' });
        const liveHtml = shell({ status, preview, demo: false, banner: preview ? '<div class="pvbar">preview</div>' : '' });
        expect(badges(demoHtml), `demo ${status}/preview=${preview}`).toBe(1);
        expect(badges(liveHtml), `live ${status}/preview=${preview}`).toBe(0);
      }
    }
  });

  it('sits outside #app so the client swapping the body cannot drop it', () => {
    const html = shell({ demo: true });
    const app = html.indexOf('<div id="app">');
    const badge = html.indexOf('<aside class="demobadge"');
    const toast = html.indexOf('class="toast"');
    expect(badge).toBeGreaterThan(app);
    expect(badge).toBeGreaterThan(html.indexOf('</main>'));
    expect(toast).toBeGreaterThan(badge);
    const markup = html.slice(badge, html.indexOf('</aside>', badge));
    expect(markup).not.toContain('tabindex');
    expect(markup).not.toContain('href=');
    expect(markup).not.toContain('<button');
    expect(markup).not.toContain('<a ');
  });

  it('labels a demo store dead end, and stays off a live store dead end', () => {
    expect(badges(productNotFoundPage('Velora', '/s/velora-hair-growth', true))).toBe(1);
    expect(badges(productNotFoundPage('Velora', '/s/velora-hair-growth', false))).toBe(0);
    expect(badges(unavailableStorePage('Velora', 'draft', true))).toBe(1);
    expect(badges(unavailableStorePage('Velora', 'draft', false))).toBe(0);
    expect(badges(errorPage('The store could not be loaded.', 'velora-hair-growth', true))).toBe(1);
    expect(badges(errorPage('The store could not be loaded.', 'velora-hair-growth', false))).toBe(0);
  });

  it('does not put a store label on the business index or on an unresolved address', () => {
    const index = indexPage(
      [{ slug: 'velora-hair-growth', name: 'Velora', tagline: null, tier: 'growth', products: 4 } as never],
      { preview: false }
    );
    expect(badges(index)).toBe(0);
    expect(badges(missingStorePage('nope', false))).toBe(0);
    expect(badges(missingStorePage(null, true))).toBe(0);
  });

  it('funnels every storefront document through the shell that gates it', () => {
    expect(workerSrc.toLowerCase()).not.toContain('<!doctype');
    expect(workerSrc.split('documentShell(').length - 1).toBeGreaterThanOrEqual(2);
    // the badge is wired into the shell itself, and only behind the demo flag
    const appAt = documentSrc.indexOf('<div id="app">${o.body}</div>');
    expect(appAt).toBeGreaterThan(-1);
    expect(documentSrc.indexOf("${o.demo ? demoBadge() : ''}", appAt)).toBeGreaterThan(appAt);
    expect(documentSrc).not.toContain('${demoBadge()}');
    // no dead-end page may hardcode demo: true again
    expect(documentSrc).not.toMatch(/demo: true/);
    // and the worker asks the store, never a constant
    expect(workerSrc).toContain('isDemoStore(store)');
    expect(workerSrc).toContain('demo: vm.demo');
  });
});

describe('demo disclosure: fixed, reachable, and out of the way', () => {
  it('ships its own styles, so the shared sheet stays untouched', () => {
    const html = shell({ demo: true });
    expect(html).toContain('<style data-demo-badge-css>');
    expect(html).toContain(DEMO_BADGE_CSS);
    expect(css).not.toContain('.demobadge');
  });

  it('is fixed to the bottom-left corner, under the toast and above the page', () => {
    const b = block(DEMO_BADGE_CSS, '.demobadge').replace(/\s+/g, '');
    expect(b).toContain('position:fixed');
    expect(b).toContain('left:calc(12px+env(safe-area-inset-left,0px))');
    expect(b).toContain('right:auto');
    expect(b).toContain('bottom:calc(12px+env(safe-area-inset-bottom,0px))');
    expect(b).toContain('border-radius:999px');
    expect(b).toContain('opacity:.85');
    const z = zIndex(DEMO_BADGE_CSS, '.demobadge');
    expect(z).toBe(80);
    expect(z).toBeLessThan(zIndex(css, '.toast'));
  });

  it('can never take a tap from a control underneath it', () => {
    const b = block(DEMO_BADGE_CSS, '.demobadge');
    expect(b).toContain('pointer-events:none');
    expect(b).not.toContain('cursor:');
  });

  it('reads as a note, with a spoken sentence, and hides its decoration', () => {
    const html = shell({ demo: true });
    const markup = html.slice(html.indexOf('<aside class="demobadge"'), html.indexOf('</aside>') + 8);
    expect(markup).toContain('role="note"');
    expect(markup).toContain('aria-label="Demo store. A fictional concept storefront');
    expect(markup).toContain('not a real shop.');
    expect(markup).toContain('class="demobadge__dot" aria-hidden="true"');
    expect(markup).toContain('class="demobadge__sep" aria-hidden="true"');
  });

  it('is a small pill that never runs past 60vw on one line', () => {
    const b = block(DEMO_BADGE_CSS, '.demobadge');
    expect(b).toContain('max-width:60vw');
    expect(b).toContain('overflow:hidden');
    expect(b).toContain('white-space:nowrap');
    expect(block(DEMO_BADGE_CSS, '.demobadge__text')).toContain('text-overflow:ellipsis');
  });
});

describe('demo disclosure: legible on every preset', () => {
  const PILL_ALPHA = 0.85 * 0.94;
  function composite(fg: string, bg: string, alpha: number): string {
    const hex = (h: string) => {
      const v = h.replace('#', '');
      const s = v.length === 3 ? v.split('').map((c) => c + c).join('') : v.slice(0, 6);
      return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
    };
    const a = hex(fg);
    const b = hex(bg);
    return (
      '#' +
      a
        .map((v, i) => Math.max(0, Math.min(255, Math.round(v * alpha + b[i] * (1 - alpha)))))
        .map((n) => n.toString(16).padStart(2, '0'))
        .join('')
    );
  }

  it('clears 4.5:1 for every design preset', () => {
    for (const preset of DESIGN_PRESETS) {
      const t = buildTheme(preset.id);
      const ratio = contrast(composite(t.ink, t.bg, PILL_ALPHA), t.bg);
      expect(ratio, `${preset.id}: badge text on badge`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('clears 4.5:1 for a store with no theme at all', () => {
    const t = view({ theme: null }).theme;
    const ratio = contrast(composite(t.ink, t.bg, PILL_ALPHA), t.bg);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});
