/**
 * Fictional-demo disclosure.
 *
 * The newer /s/<slug> links get shown to prospects, so every storefront
 * document has to say, on the page and not only in the sales conversation,
 * that it is a fictional demo of the service. These tests pin the parts that
 * can silently rot: that the label rides in the document shell (so no route and
 * no client-side re-render can miss it), that store-context pages keep it while
 * the business index does not claim to be a store, that the fixed badge can
 * never swallow a tap or cover the phone buy bar, that its styles travel with
 * the markup instead of depending on the shared sheet, and that it stays
 * legible on every design preset.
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
import { buildViewModel } from '../src/lib/view-model';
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
    ...over,
  });
}

/** Count of the disclosure itself, i.e. one label per document. */
function badges(html: string): number {
  return html.split('<aside class="demobadge"').length - 1;
}

/**
 * The declaration block for one selector, read out of the real CSS. Matches the
 * selector only where the rule actually starts, so `.demobadge` cannot be found
 * inside `.demobadge__dot`.
 */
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

describe('demo disclosure: every storefront document carries it', () => {
  it('puts one labelled badge in the store shell, with the demo wording', () => {
    const html = shell();
    expect(badges(html)).toBe(1);
    expect(html).toContain('class="demobadge"');
    expect(html).toContain('Demo store');
    expect(html).toContain('Fictional concept');
    // the visible line and the constant can never drift apart
    expect(DEMO_BADGE_TEXT).toBe('Demo store · Fictional concept');
    expect(html).toContain('<span class="demobadge__text">Demo store <span class="demobadge__sep"');
  });

  it('is there for every status and both preview modes the store page can be served with', () => {
    const statuses: DocumentOptions['status'][] = ['ok', 'error', 'missing', 'unavailable', 'empty'];
    for (const status of statuses) {
      for (const preview of [false, true]) {
        const html = shell({ status, preview, banner: preview ? '<div class="pvbar">preview</div>' : undefined });
        expect(badges(html), `${status}/preview=${preview} should have exactly one label`).toBe(1);
      }
    }
  });

  it('sits outside #app so the client swapping the body cannot drop it', () => {
    const html = shell();
    const app = html.indexOf('<div id="app">');
    const badge = html.indexOf('<aside class="demobadge"');
    const toast = html.indexOf('class="toast"');
    expect(badge).toBeGreaterThan(app);
    expect(badge).toBeGreaterThan(html.indexOf('</main>'));
    // a toast paints over it, never under it
    expect(toast).toBeGreaterThan(badge);
    // nothing focusable inside it: it can never join the tab order
    const markup = html.slice(badge, html.indexOf('</aside>', badge));
    expect(markup).not.toContain('tabindex');
    expect(markup).not.toContain('href=');
    expect(markup).not.toContain('<button');
    expect(markup).not.toContain('<a ');
  });

  it('keeps the label on the store-context dead ends', () => {
    const pages: Array<[string, string]> = [
      ['product not found', productNotFoundPage('Velora', '/s/velora-hair-growth')],
      ['store unavailable', unavailableStorePage('Velora', 'draft')],
      ['store did not load', errorPage('The store could not be loaded.', 'velora-hair-growth')],
    ];
    for (const [name, html] of pages) {
      expect(badges(html), name).toBe(1);
    }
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

  it('funnels every storefront document through the shell that adds it', () => {
    // No hand-rolled documents in the worker: a page that bypasses the shell
    // bypasses the disclosure with it.
    expect(workerSrc.toLowerCase()).not.toContain('<!doctype');
    expect(workerSrc.split('documentShell(').length - 1).toBeGreaterThanOrEqual(2);
    // and the badge is wired into the shell itself, not per call site
    const appAt = documentSrc.indexOf('<div id="app">${o.body}</div>');
    expect(appAt).toBeGreaterThan(-1);
    expect(documentSrc.indexOf('${demoBadge()}', appAt)).toBeGreaterThan(appAt);
    const mainAt = documentSrc.indexOf('<main id="main">${opts.inner}</main>');
    expect(mainAt).toBeGreaterThan(-1);
    expect(documentSrc.indexOf('${opts.demo ? demoBadge() : \'\'}', mainAt)).toBeGreaterThan(mainAt);
  });

  it('reads as a note, with a spoken sentence, and hides its decoration', () => {
    const html = shell();
    const markup = html.slice(html.indexOf('<aside class="demobadge"'), html.indexOf('</aside>') + 8);
    expect(markup).toContain('role="note"');
    expect(markup).toContain('aria-label="Demo store. A fictional concept storefront');
    expect(markup).toContain('not a real shop.');
    expect(markup).toContain('class="demobadge__dot" aria-hidden="true"');
    expect(markup).toContain('class="demobadge__sep" aria-hidden="true"');
  });
});

describe('demo disclosure: fixed, reachable, and out of the way', () => {
  it('ships its own styles, so the shared sheet stays untouched', () => {
    const html = shell();
    expect(html).toContain('<style data-demo-badge-css>');
    expect(html).toContain(DEMO_BADGE_CSS);
    // no second source of truth: the badge is not also in app.css
    expect(css).not.toContain('.demobadge');
  });

  it('is fixed to the bottom-left corner, under the toast and above the page', () => {
    // Owner report: the label covered "a lot" of the phone. It is a corner
    // pill now, bottom-left, one line, a little transparent.
    const b = block(DEMO_BADGE_CSS, '.demobadge').replace(/\s+/g, '');
    expect(b).toContain('position:fixed');
    expect(b).toContain('left:calc(12px+env(safe-area-inset-left,0px))');
    expect(b).toContain('right:auto');
    expect(b).toContain('bottom:calc(12px+env(safe-area-inset-bottom,0px))');
    expect(b).toContain('border-radius:999px');
    expect(b).toContain('opacity:.85');
    expect(b).toContain('padding:4px9px');
    const z = zIndex(DEMO_BADGE_CSS, '.demobadge');
    expect(z).toBe(80);
    expect(z).toBeLessThan(zIndex(css, '.toast'));
  });

  it('can never take a tap from a control underneath it', () => {
    const b = block(DEMO_BADGE_CSS, '.demobadge');
    expect(b).toContain('pointer-events:none');
    expect(b).not.toContain('cursor:');
  });

  it('is a small pill that never runs past 60vw on one line', () => {
    const b = block(DEMO_BADGE_CSS, '.demobadge');
    expect(b).toContain('max-width:60vw');
    expect(b).toContain('overflow:hidden');
    expect(b).toContain('white-space:nowrap');
    expect(block(DEMO_BADGE_CSS, '.demobadge__text')).toContain('text-overflow:ellipsis');
    // one step smaller under 380px, so the label still fits on a small phone
    const narrowAt = DEMO_BADGE_CSS.indexOf('@media (max-width:380px)');
    expect(narrowAt).toBeGreaterThan(-1);
    expect(DEMO_BADGE_CSS.slice(narrowAt, narrowAt + 120)).toContain('font-size:.53rem');
  });

  it('sits above the floating tab bar on a phone, and drops back when it goes', () => {
    const mobile = DEMO_BADGE_CSS.indexOf('@media (max-width:859px)');
    expect(mobile).toBeGreaterThan(-1);
    const rule = DEMO_BADGE_CSS.slice(mobile, DEMO_BADGE_CSS.indexOf('}', mobile)).replace(/\s+/g, '');
    // the tab bar is now a floating capsule: ~60px tall, lifted 10px off the
    // bottom edge, so the badge clears its top edge at 82px plus the safe area
    expect(rule).toContain('bottom:calc(82px+env(safe-area-inset-bottom,0px))');
    // and the bar comes back to the corner whenever the tab bar is not there
    expect(DEMO_BADGE_CSS).toContain(
      'body.nav-open .demobadge,body.cart-open .demobadge{bottom:calc(12px + env(safe-area-inset-bottom,0px))}'
    );
    // the tab bar itself is fixed, inset from the edges, and sits 10px up off
    // the bottom edge, which is exactly the room the badge leaves for it
    expect(css).toMatch(/\.tabbar \{\s*display: grid;[\s\S]{0,200}?position: fixed/);
    expect(css).toMatch(/\.tabbar \{[\s\S]{0,400}?bottom: calc\(10px \+ env\(safe-area-inset-bottom/);
  });

  it('lifts over the phone buy bar with the same step the toast uses', () => {
    const lifted = 'bottom:calc(78px+env(safe-area-inset-bottom,0px))';
    const own = block(DEMO_BADGE_CSS, 'body.has-pdbuy .demobadge').replace(/ /g, '');
    const toast = block(css, 'body.has-pdbuy .toast').replace(/ /g, '');
    expect(own).toContain(lifted);
    expect(toast).toContain(lifted);
  });

  it('prints in the flow instead of over the page', () => {
    const printAt = DEMO_BADGE_CSS.indexOf('@media print');
    expect(printAt).toBeGreaterThan(-1);
    expect(DEMO_BADGE_CSS.slice(printAt)).toContain('.demobadge{position:static');
  });
});

describe('demo disclosure: legible on every preset', () => {
  // The pill is --ink at 94% over the page, --bg as its text, and the whole
  // badge at 85% opacity. Compositing both alphas over the page gives the
  // pair a reader actually sees: 0.85 * 0.94 = 0.799 of ink over the page,
  // and --bg text (which composites to --bg, since the page is --bg too).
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
