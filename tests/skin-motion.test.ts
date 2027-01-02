import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { injectSkinLayer, skinCurrencyLocale, skinCurrencySymbol } from '../src/wig/skin';

describe('skincare Growth motion parity layer', () => {
  it('loads the additive motion stylesheet and deferred behaviour on the store page', () => {
    const html = injectSkinLayer('<html><head></head><body></body></html>', '/tpl-skin/neria-skin');
    expect(html).toContain('/tpl-skin/neria-skin/__layer/skin-motion.css');
    expect(html).toContain('/tpl-skin/neria-skin/__layer/skin-motion.js');
    expect(html).toContain('<script defer');
  });

  it('provides touch feedback, section reveals, card motion and reduced-motion support', () => {
    const css = readFileSync('public/skin-layer/skin-motion.css', 'utf8');
    const js = readFileSync('public/skin-layer/skin-motion.js', 'utf8');
    expect(css).toContain('.ax-skin-pressed');
    expect(css).toContain('.ax-skin-reveal');
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).toContain('ax-skin-shimmer');
    expect(css).toContain('.ax-skin-hero.ax-skin-in');
    expect(css).toContain('.ax-skin-hero-media.ax-skin-in');
    expect(css).toContain('z-index: 10041');
    expect(css).toContain('overscroll-behavior: contain');
    expect(js).toContain('pointerdown');
    expect(js).toContain('IntersectionObserver');
    expect(js).toContain('prepareHero');
    expect(js).toContain('transitionDelay');
    expect(js).toContain('syncMobileMenu');
    expect(js).toContain('ax-skin-menu-open');
    expect(js).toContain('MutationObserver');
    expect(js).toContain('prefers-reduced-motion: reduce');
  });
});

describe('skincare Growth currency presentation', () => {
  it('uses the correct symbols for supported storefront currencies', () => {
    expect(skinCurrencySymbol('NGN')).toBe('₦');
    expect(skinCurrencySymbol('KES')).toBe('KSh');
    expect(skinCurrencySymbol('GHS')).toBe('GH₵');
    expect(skinCurrencySymbol('ZAR')).toBe('R');
    expect(skinCurrencySymbol('AED')).toBe('د.إ');
    expect(skinCurrencySymbol('SAR')).toBe('ر.س');
    expect(skinCurrencySymbol('EUR')).toBe('€');
    expect(skinCurrencySymbol('USD')).toBe('$');
  });

  it('uses a matching locale for supported markets and does not default unknown currencies to dollars', () => {
    expect(skinCurrencyLocale('KES')).toBe('en-KE');
    expect(skinCurrencyLocale('ZAR')).toBe('en-ZA');
    expect(skinCurrencyLocale('AED')).toBe('en-AE');
    expect(skinCurrencySymbol('XXX')).toBe('XXX');
  });
});
