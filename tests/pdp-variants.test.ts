/**
 * Product variations on the baseline (Starter and non-master Growth) storefront.
 *
 * The picker is rendered only for a product that carries variation groups, so
 * every assertion here has a negative twin: a product without variants must
 * render the exact markup it rendered before this feature existed.
 */
import { describe, expect, it } from 'vitest';
import { buildViewModel, normaliseVariants } from '../src/lib/view-model';
import { productBody } from '../src/render/markup';
import type { Product, Store } from '../src/lib/types';
import { readFileSync } from 'node:fs';

const store = (over: Record<string, unknown> = {}): Store =>
  ({
    id: 'store-fixed',
    name: 'Velora Hair',
    slug: 'velora-hair',
    tagline: 'Wigs',
    logo_url: null,
    theme: null,
    currency: 'NGN',
    whatsapp_number: '2349049787588',
    status: 'live',
    tier: 'starter',
    ...over,
  }) as never;

const product = (over: Record<string, unknown> = {}): Product =>
  ({
    store_id: 'store-fixed',
    id: 'p1',
    name: 'Adaeze Bone Straight',
    description: 'A wig.',
    price: 285000,
    price_was: null,
    currency: 'NGN',
    category: 'Wigs',
    image_url: 'https://cdn.example/a.jpg',
    images: ['https://cdn.example/a.jpg'],
    stock_status: 'in_stock',
    is_visible: true,
    sort_order: 1,
    variants: [],
    ...over,
  }) as never;

const GROUPS = [
  {
    id: 'length',
    name: 'Length',
    required: true,
    options: [
      { label: '24 inch', priceDelta: 50000, available: true },
      { label: '30 inch', priceDelta: 95000, available: true },
      { label: '34 inch', priceDelta: 0, available: false },
    ],
  },
  {
    id: 'texture',
    name: 'Texture',
    required: false,
    options: [
      { label: 'Bone straight', priceDelta: 0, available: true },
      { label: 'Body wave', priceDelta: 15000, available: true },
    ],
  },
];

const vmFor = (p: Product, over: Record<string, unknown> = {}) =>
  buildViewModel(store(over), [p], { resolution: { preview: false, tierOverride: null, imageBase: '' } as never });

describe('normaliseVariants', () => {
  it('keeps a well formed group, prices and availability intact', () => {
    const out = normaliseVariants(GROUPS);
    expect(out).toHaveLength(2);
    expect(out[0].id).toBe('length');
    expect(out[0].required).toBe(true);
    expect(out[0].options[1]).toEqual({ label: '30 inch', priceDelta: 95000, available: true });
    expect(out[0].options[2].available).toBe(false);
    expect(out[1].required).toBe(false);
  });

  it('accepts negative price adjustments and defaults a missing delta to zero', () => {
    const out = normaliseVariants([
      { id: 'g', name: 'Colour', options: [{ label: 'Natural', priceDelta: -5000 }, { label: 'Jet' }] },
    ]);
    expect(out[0].options[0].priceDelta).toBe(-5000);
    expect(out[0].options[1].priceDelta).toBe(0);
  });

  it('drops malformed input instead of rendering a broken picker', () => {
    expect(normaliseVariants(null)).toEqual([]);
    expect(normaliseVariants({})).toEqual([]);
    expect(normaliseVariants('[]')).toEqual([]);
    expect(
      normaliseVariants([
        null,
        { name: '   ', options: [{ label: 'x' }] },
        { name: 'Length', options: [] },
        { name: 'Texture', options: [{ label: '' }, { nope: 1 }] },
      ])
    ).toEqual([]);
  });

  it('trims labels, drops duplicate options and de-duplicates group ids', () => {
    const out = normaliseVariants([
      { id: 'length', name: ' Length ', options: [{ label: ' 24 inch ' }, { label: '24 inch' }] },
      { id: 'length', name: 'Length again', options: [{ label: '30 inch' }] },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].name).toBe('Length');
    expect(out[0].options).toEqual([{ label: '24 inch', priceDelta: 0, available: true }]);
  });

  it('derives a slug id when a group arrives without one', () => {
    const out = normaliseVariants([{ name: 'Lace Type', options: [{ label: 'HD' }] }]);
    expect(out[0].id).toBe('lace-type');
  });
});

describe('storefront picker markup', () => {
  it('renders one fieldset per group with required and optional marked', () => {
    const vm = vmFor(product({ variants: GROUPS }) as never);
    const html = productBody(vm, vm.products[0]);
    expect(html).toContain('data-variants');
    expect(html).toContain('data-pid="p1"');
    expect((html.match(/data-vgroup/g) || []).length).toBe(2);
    expect(html).toContain('data-gname="Length"');
    expect(html).toContain('data-required="1"');
    expect(html).toContain('data-gname="Texture"');
    expect(html).toContain('data-required="0"');
    expect(html).toContain('pd__opts-flag">Optional');
  });

  it('ships the price delta on every option so the client can price a pick', () => {
    const vm = vmFor(product({ variants: GROUPS }) as never);
    const html = productBody(vm, vm.products[0]);
    expect(html).toContain('data-label="24 inch" data-delta="50000"');
    expect(html).toContain('data-label="Body wave" data-delta="15000"');
  });

  it('makes an unavailable option unselectable and labels it', () => {
    const vm = vmFor(product({ variants: GROUPS }) as never);
    const html = productBody(vm, vm.products[0]);
    expect(html).toContain('is-off');
    expect(html).toMatch(/data-label="34 inch"[^>]*disabled aria-disabled="true"/);
    expect(html).toContain('pd__opt-note">Unavailable');
    // available options carry no disabled attribute
    expect(html).not.toMatch(/data-label="24 inch"[^>]*disabled/);
  });

  it('holds the add buttons closed until a required group is answered', () => {
    const vm = vmFor(product({ variants: GROUPS }) as never);
    const html = productBody(vm, vm.products[0]);
    expect(html).toMatch(/data-needs-pick[^>]*>Choose options</);
    expect(html).not.toMatch(/data-add="p1"[^>]*>Add to cart</);
  });

  it('leaves a product without variations exactly as it was', () => {
    const vm = vmFor(product());
    const html = productBody(vm, vm.products[0]);
    expect(html).not.toContain('data-variants');
    expect(html).not.toContain('pd__opts');
    expect(html).not.toContain('data-needs-pick');
    expect(html).toContain('>Add to cart</button>');
  });

  it('uses the same picker on a Growth store without the master template', () => {
    const vm = vmFor(product({ variants: GROUPS }) as never, { tier: 'growth' });
    const html = productBody(vm, vm.products[0]);
    expect(html).toContain('data-vgroup');
    expect((html.match(/data-vgroup/g) || []).length).toBe(2);
  });

  it('drops invalid variant rows rather than rendering them', () => {
    const vm = vmFor(product({ variants: [{ name: '', options: [] }, 'nope'] }) as never);
    const html = productBody(vm, vm.products[0]);
    expect(html).not.toContain('data-variants');
  });
});

describe('client wiring', () => {
  const app = readFileSync('src/client/app.js', 'utf8');

  it('prices an option pick against the base price and keeps selections on the add buttons', () => {
    expect(app).toContain('data-variants');
    expect(app).toContain('dataset.selections');
    expect(app).toContain('data-pd-price');
  });

  it('refuses an add while a required group is unanswered', () => {
    expect(app).toMatch(/needsPick|needs-pick/);
    expect(app).toContain('Choose options');
  });

  it('runs the picker on boot and after a re-render', () => {
    expect((app.match(/\n\s{2,6}variants\(\);/g) || []).length).toBe(2);
  });
});

describe('the toast names the product and offers a working action', () => {
  const app = readFileSync('src/client/app.js', 'utf8');
  const css = readFileSync('src/styles/app.css', 'utf8');

  it('distinguishes a first add from a quantity increase', () => {
    expect(app).toMatch(/toast__name/);
    expect(app).toContain('added to your bag');
    expect(app).toMatch(/quantity/);
  });

  it('carries an action that opens the cart', () => {
    expect(app).toContain('toast__action');
    expect(app).toMatch(/View bag/);
    expect(app).toMatch(/toastOpenCart/);
  });

  it('uses polite status semantics', () => {
    expect(app).toMatch(/aria-live/);
    expect(app).toContain('status');
  });

  it('styles the toast text, option summary and action', () => {
    for (const cls of ['.toast__text', '.toast__name', '.toast__opt', '.toast__action', '.cart__opts']) {
      expect(css).toContain(cls);
    }
  });

  it('keeps the toast clear of the safe area and still respects reduced motion', () => {
    expect(css).toContain('env(safe-area-inset-bottom');
    expect(css).toMatch(/prefers-reduced-motion/);
  });
});

describe('wig growth toast (public/wig-growth)', () => {
  const growth = readFileSync('public/wig-growth/app/growth.js', 'utf8');
  const base = readFileSync('public/wig-growth/assets/base.css', 'utf8');

  it('says which of the two things happened', () => {
    expect(growth).toContain('increased');
    expect(growth).toContain('added to your bag');
    expect(growth).toContain('quantity');
  });

  it('summarises the selected options when there are any', () => {
    expect(growth).toMatch(/variantName.*option|selections/);
  });

  it('has a View bag action wired to the cart, not a dead pill', () => {
    expect(growth).toContain('View bag');
    expect(growth).toMatch(/dismissToast/);
    expect(base).toContain('.toast__action');
  });

  it('never eats taps while hidden', () => {
    expect(base).toContain('.toast:not(.is-visible){pointer-events:none}');
  });
});
