/**
 * Fictional-demo disclosure.
 *
 * The newer /s/<slug> links get shown to prospects, so every storefront
 * document has to say, on the page and not only in the sales conversation,
 * that it is a fictional demo of the service. These tests pin the parts that
 * can silently rot: that the label is in the document shell (so no route and no
 * client-side re-render can miss it), that store-context pages keep it while
 * the business index does not claim to be a store, that the fixed badge can
 * never swallow a tap or cover the phone buy bar, that it stays legible on
 * every design preset, and that the first paint already carries it.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  CRITICAL_CSS,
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
  return html.split('data-demo-badge').length - 1;
}

/** The declaration block for one selector, so assertions read the real CSS. */
function block(selector: string): string {
  const at = css.indexOf(selector + ' {');
  expect(at, `${selector} should exist in app.css`).toBeGreaterThan(-1);
  const open = css.indexOf('{', at);
  const close = css.indexOf('}', open);
  return css.slice(open + 1, close);
}

function zIndex(selector: string): number {
  const m = block(selector).match(/z-index:\s*(-?\d+)/);
  return m ? Number(m[1]) : NaN;
}