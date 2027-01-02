import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { injectSkinLayer } from '../src/wig/skin';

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
    expect(js).toContain('pointerdown');
    expect(js).toContain('IntersectionObserver');
    expect(js).toContain('MutationObserver');
    expect(js).toContain('prefers-reduced-motion: reduce');
  });
});
