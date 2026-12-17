// Header clearance, opaque bar and long-name behaviour.
// The owner's "header eats the hero" report was three faults stacked: a bar
// translucent by accident, a head-height token that never reached the preview
// banner, and a brand name truncating at first pressure.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildViewModel } from '../src/lib/view-model';
import { header } from '../src/render/markup';
import type { Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

const resolution: Resolution = {
  slug: 'jolly-boys',
  host: 'anaxx-storefront-preview.pages.dev',
  source: 'subdomain',
  preview: true,
  tierOverride: null,
  malformed: false,
  reason: null as unknown as Resolution['reason'],
};

function store(over: Partial<Store> = {}): Store {
  return {
    id: 'st-jb',
    name: 'Jolly Boys',
    slug: 'jolly-boys',
    tagline: 'Vapes and more',
    logo_url: null,
    theme: null,
    currency: 'NGN',
    whatsapp_number: '2348012345678',
    status: 'draft',
    tier: 'starter',
    ...over,
  } as Store;
}

const products = [1, 2, 3].map((i) => ({
  id: 'p' + i, name: 'Piece ' + i, price: 1000, image_url: null, category: 'C',
  stock_status: 'in_stock', sort_order: i, description: null, price_was: null, is_visible: true,
}));

const vm = (over: Partial<Store> = {}) =>
  buildViewModel(store(over), products as never, { resolution, categories: [] as never });

const css = readFileSync('src/styles/app.css', 'utf8');

describe('header clearance', () => {
  it('the bar is opaque, never a translucent panel over hero content', () => {
    const i = css.indexOf(String.fromCharCode(10) + '.head {');
    const rule = css.slice(i, css.indexOf('}', i));
    // an opaque bar may only ever declare backdrop-filter: none
    expect(rule).toMatch(/backdrop-filter:\s*none/);
    expect(rule).toContain('var(--head-bg');
  });

  it('head height is available below root and headings clear it on scroll', () => {
    expect(css).toMatch(/--head-total:/);
    expect(css).toMatch(/body\.has-preview[^{]*\{[^}]*--pb-h/);
    expect(css).toMatch(/scroll-margin-top:\s*calc\(var\(--head-total/);
  });

  it('a logo-less store shows its own initials, not the Anaxx mark', () => {
    const html = header(vm());
    expect(html).toContain('class="brand__mark"');
    expect(html).toContain('>JB<');
    expect(html).not.toContain('ANAXX');
  });

  it('a long name flags itself so it shrinks before it is cut', () => {
    expect(header(vm())).toContain('data-long="0"');
    const long = header(vm({ name: 'Jolly Boys Vape Kingdom' }));
    expect(long).toContain('data-long="1"');
    expect(long).toContain('title="Jolly Boys Vape Kingdom"');
  });

  it('the brand column can shrink while the controls keep their width', () => {
    const i = css.indexOf(String.fromCharCode(10) + '.brand {');
    const rule = css.slice(i, css.indexOf('}', i));
    expect(rule).toContain('min-width: 0');
  });

  it('an uploaded header logo occupies the brand slot by itself', () => {
    const html = header(vm({ logo_url: 'https://cdn.example.com/wordmark.png' }));
    const brand = html.match(/<a class="brand[^"]*"[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? '';
    expect(brand).toContain('class="brand__logo"');
    expect(brand).not.toContain('brand__word');
    expect(brand).not.toContain('<span class="brand__word"');
    expect(brand).not.toContain('<span class="brand__accent"');
    expect(html).toContain('brand--image');
  });


  it('gives an uploaded logo descriptive store-name alt text', () => {
    const html = header(vm({ logo_url: 'https://cdn.example.com/wordmark.png' }));
    expect(html).toContain('alt="Jolly Boys"');
    expect(html).toContain('width="280" height="50"');
  });

});