import { readFileSync, readdirSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import {
  chromeCss, chromeScript, heroCardFor, newnessRows, textOverridesFor, wordmarkPositionCss,
} from '../src/wig/store-chrome';
import { applySkinCartKey, applySkinBundle, skinCartKey } from '../src/wig/skin';
import { applyStarterProductFlags, productRowsFor, cartStorageKey } from '../src/wig/starter';
import type { Product, Store } from '../src/lib/types';

const NOW = Date.parse('2026-12-22T12:00:00Z');
const hoursAgo = (h: number) => new Date(NOW - h * 3600_000).toISOString();
const store = { id: 'row-2', slug: 'glow', name: 'Glow', whatsapp_number: '2348012345678' };

describe('NEW badges', () => {
  it('are date-only: the old manual flag cannot keep a product new', () => {
    const rows = newnessRows(
      [{ id: 'a', created_at: hoursAgo(71) }, { id: 'b', created_at: hoursAgo(73), is_new: true } as never],
      NOW
    );
    expect(rows.map((r) => r.is_new)).toEqual([true, false]);
  });
  it('wig starter rows ignore the stored flag', () => {
    const [row] = productRowsFor([{ id: 'a', is_new: true, created_at: '2020-01-01T00:00:00Z' } as Product]) as Product[];
    expect(row!.is_new).toBe(false);
  });
});

describe('recent additions', () => {
  it('wig starter orders by upload time', () => {
    const out = applyStarterProductFlags('featured:t<8,isNew:t<3;u=n.filter(a=>a.isNew).slice(0,3)');
    expect(out).toContain('b.createdAt).localeCompare');
  });
});

describe('WhatsApp', () => {
  it('keeps product and checkout order links usable', () => {
    const css = chromeCss({}, { hasWhatsApp: true });
    expect(css).not.toContain('a[href*="wa.me"]');
    expect(css).toContain('.wa-float{display:none!important}');
  });
});

describe('cart isolation', () => {
  it('gives a recreated slug a different bag', () => {
    expect(skinCartKey('glow', 'row-1')).not.toBe(skinCartKey('glow', 'row-2'));
    expect(cartStorageKey('glow', 'row-1')).not.toBe(cartStorageKey('glow', 'row-2'));
  });
  it('rewrites the compiled skincare key', () => {
    expect(applySkinCartKey('const kd=`${se.slug}_cart_v1`,x=1', store as Store)).toBe('const kd="glow_row-2_cart_v1",x=1');
  });
});

describe('editable text and hero card', () => {
  const theme = {
    text_overrides: { 'Shop by Category': 'Our ranges', 'Message {store}': 'Text {store}', Empty: '' },
    hero_card: { hide_text: true, button_text: 'Order', button_url: '/shop' },
  };
  it('substitutes the store name and ignores blank values', () => {
    expect(textOverridesFor(theme, 'Glow')).toEqual({ 'Shop by Category': 'Our ranges', 'Message Glow': 'Text Glow' });
  });
  it('keeps button destinations safe and store-relative', () => {
    expect(heroCardFor(theme, store)!.buttonHref).toBe('/s/glow/shop');
    expect(heroCardFor({ hero_card: { button_url: 'javascript:alert(1)' } }, store)!.buttonHref).toBe('');
  });
  it('applies both in the browser, including content mounted later', async () => {
    const dom = new JSDOM(
      `<body><h2>Shop by Category</h2><div class="hero__floating"><p class="hero__floating-text">t</p></div>${chromeScript({ ...store, theme })}<div id="late"></div></body>`,
      { runScripts: 'dangerously', pretendToBeVisual: true }
    );
    const d = dom.window.document;
    await new Promise((r) => setTimeout(r, 60));
    d.getElementById('late')!.innerHTML = '<p>Message Glow</p>';
    await new Promise((r) => setTimeout(r, 60));
    expect(d.querySelector('h2')!.textContent).toBe('Our ranges');
    expect(d.querySelector('#late p')!.textContent).toBe('Text Glow');
    expect((d.querySelector('.hero__floating-text') as HTMLElement).style.display).toBe('none');
    expect(d.querySelector('.ax-card-btn')!.getAttribute('href')).toBe('/s/glow/shop');
  });
});

describe('wordmark position', () => {
  it('targets both header families and leaves the default alone', () => {
    expect(wordmarkPositionCss({})).toBe('');
    const css = wordmarkPositionCss({ wordmark_position: 'center' });
    expect(css).toContain('.header-inner,.site-header__inner');
    expect(css).toContain('.brand,.wordmark');
  });
});

describe('compiled bundles stay valid JavaScript', () => {
  const dir = 'public/skin-growth/assets';
  const file = readdirSync(dir).find((f) => /^index-.*\.js$/.test(f))!;
  const bundle = readFileSync(`${dir}/${file}`, 'utf8');
  for (const blankCopy of [true, false]) {
    it(`skincare growth with blankCopy=${blankCopy}`, () => {
      const out = applySkinBundle(bundle, { ...store, theme: { blankCopy } } as unknown as Store, 'https://x.test/__db',
        { products: 0, categories: [], blankCopy });
      expect(() => transformSync(out, { loader: 'js', format: 'esm' })).not.toThrow();
    });
  }
});

describe('sample categories', () => {
  it('are replaced in the skincare footer by the store categories', () => {
    const dir = 'public/skin-growth/assets';
    const bundle = readFileSync(`${dir}/${readdirSync(dir).find((f) => /^index-.*\.js$/.test(f))}`, 'utf8');
    const out = applySkinBundle(bundle, store as unknown as Store, 'https://x.test/__db',
      { products: 1, categories: [{ slug: 'oils', name: 'Oils', image: '' }], blankCopy: true });
    expect(out).toContain('{label:"Oils",href:"/category/oils"}');
    expect(out).not.toContain('href:"/category/cleansers"');
  });
});
