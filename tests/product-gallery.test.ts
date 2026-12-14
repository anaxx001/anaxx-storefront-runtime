/**
 * Product gallery: up to 5 photos per product, Wig Growth master only.
 *
 * The gallery is a master-template opt-in. A document only carries
 * data-wig="master" + data-tier="growth" when the store's own theme names the
 * master, so every assertion below has a negative twin: a starter store, a
 * skincare store and a one-photo product must render exactly what they rendered
 * before (one pd__img, no wrapper, no thumbs).
 */
import { describe, expect, it } from 'vitest';
import { buildViewModel } from '../src/lib/view-model';
import { collection, productBody } from '../src/render/markup';
import { CRITICAL_CSS } from '../src/render/critical-css.generated';
import type { Product, Store } from '../src/lib/types';
import { gallery, primaryImage } from '../src/lib/types';
import { readFileSync } from 'node:fs';

const WIG_THEME = { ink: '#291c1b', cream: '#faf6f0', accent: '#c5a16b', accentDeep: '#a8854f', sand: '#e9dfd3', template: 'wig' };

const store = (over: Record<string, unknown> = {}): Store =>
  ({
    id: 'store-fixed',
    name: 'Velora Hair',
    slug: 'velora-hair-growth',
    tagline: 'Wigs',
    logo_url: null,
    theme: WIG_THEME,
    currency: 'NGN',
    whatsapp_number: '2349049787588',
    status: 'live',
    tier: 'growth',
    ...over,
  }) as never;

const product = (over: Record<string, unknown> = {}): Product =>
  ({
    store_id: 'store-fixed',
    id: 'p1',
    name: 'Adaeze Bone Straight Lace Front',
    description: 'A wig.',
    price: 285000,
    price_was: null,
    currency: 'NGN',
    category: 'Wigs',
    image_url: 'https://cdn.example/a.jpg',
    images: ['https://cdn.example/a.jpg', 'https://cdn.example/b.jpg', 'https://cdn.example/c.jpg'],
    stock_status: 'in_stock',
    is_visible: true,
    sort_order: 1,
    ...over,
  }) as never;

const resolution = () => ({ preview: false, tierOverride: null, imageBase: '' }) as never;
const vmFor = (s: Store, ps: Product[]) => buildViewModel(s, ps, { resolution: resolution() });

describe('product gallery, max 5 photos', () => {
  it('caps the gallery at 5 and keeps the first photo primary', () => {
    const many = ['1', '2', '3', '4', '5', '6', '7'].map((n) => `https://cdn.example/${n}.jpg`);
    expect(gallery(product({ images: many, image_url: many[0] }) as never)).toHaveLength(5);
    expect(primaryImage(product({ images: many, image_url: many[0] }) as never)).toBe('https://cdn.example/1.jpg');
  });

  it('degrades to the single image_url when images is empty', () => {
    const only = product({ images: [], image_url: 'https://cdn.example/only.jpg' });
    expect(gallery(only as never)).toEqual(['https://cdn.example/only.jpg']);
    expect(primaryImage(only as never)).toBe('https://cdn.example/only.jpg');
  });

  it('renders a wrapper plus one thumb per photo on a growth wig document', () => {
    const s = store();
    const p = product();
    const vm = vmFor(s, [p]);
    const html = productBody(vm, vm.products[0]);
    expect(html).toContain('<div class="pd__shots">');
    expect(html).toContain('<ul class="pd__thumbs"');
    expect((html.match(/data-pdimg=/g) || []).length).toBe(3);
    expect(html).toContain('aria-current="true"');
    // the main image is the primary, not the last photo
    expect(html).toContain('class="pd__img" src="https://cdn.example/a.jpg"');
  });

  it('never emits more than 5 thumbs', () => {
    const many = ['1', '2', '3', '4', '5', '6'].map((n) => `https://cdn.example/${n}.jpg`);
    const s = store();
    const vm = vmFor(s, [product({ images: many, image_url: many[0] }) as never]);
    const html = productBody(vm, vm.products[0]);
    expect((html.match(/data-pdimg=/g) || []).length).toBe(5);
  });

  it('leaves a starter store exactly as it was: no wrapper, no thumbs', () => {
    const s = store({ tier: 'starter', theme: null });
    const vm = vmFor(s, [product()]);
    const html = productBody(vm, vm.products[0]);
    expect(html).not.toContain('pd__shots');
    expect(html).not.toContain('pd__thumbs');
    expect(html).toContain('<figure class="pd__media">');
  });

  it('leaves a growth skincare store (no master template) without a gallery', () => {
    const s = store({ slug: 'neria-skin', theme: { ink: '#193d32', cream: '#faf6f0', accent: '#2f6b57' } });
    const vm = vmFor(s, [product()]);
    const html = productBody(vm, vm.products[0]);
    expect(html).not.toContain('pd__shots');
    expect(html).not.toContain('pd__thumbs');
  });

  it('leaves a product with only image_url without a gallery', () => {
    const s = store();
    const vm = vmFor(s, [product({ images: [], image_url: 'https://cdn.example/only.jpg' }) as never]);
    const html = productBody(vm, vm.products[0]);
    expect(html).not.toContain('pd__shots');
    expect(html).not.toContain('pd__thumbs');
    expect(html).toContain('src="https://cdn.example/only.jpg"');
  });

  it('keeps product cards on the primary photo', () => {
    const s = store();
    const vm = vmFor(s, [product()]);
    const html = collection(vm);
    expect(html).toContain('https://cdn.example/a.jpg');
    expect(html).not.toContain('https://cdn.example/b.jpg');
  });

  it('scopes every gallery rule to a growth master document', () => {
    expect(CRITICAL_CSS).toContain('.pd__shots');
    for (const rule of CRITICAL_CSS.split('}')) {
      if (!rule.includes('.pd__shots') && !rule.includes('.pd__thumb')) continue;
      const selector = rule.split('{')[0].trim();
      if (!selector || selector.startsWith('@')) continue;
      expect(selector).toContain("[data-tier='growth'][data-wig='master']");
    }
  });

  it('ships the tap-to-swap handler in the client bundle', () => {
    const js = readFileSync('src/client/app.js', 'utf8');
    expect(js).toContain('function pdGallery');
    expect(js).toContain('data-pdimg');
    expect(js).toContain('pdGallery();');
  });
});
