import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const script = readFileSync(resolve(process.cwd(), 'public/wig-layer/reviews.js'), 'utf8');
const styles = readFileSync(resolve(process.cwd(), 'public/wig-layer/reviews.css'), 'utf8');
const chrome = readFileSync(resolve(process.cwd(), 'src/wig/store-chrome.ts'), 'utf8');

describe('Shared customer review layer', () => {
  it('ships valid standalone JavaScript and has template-agnostic placement fallbacks', () => {
    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain('/__anaxx/reviews/');
    expect(script).toContain('[data-anaxx-reviews-anchor]');
    expect(script).toContain('rootNode.querySelector("main") || rootNode');
    expect(script).toContain('Loved by customers');
  });

  it('is injected by the shared store chrome used by storefront templates', () => {
    expect(chrome).toContain('data-anaxx-store="${safeSlug}"');
    expect(chrome).toContain('/wig-layer/reviews.css');
    expect(chrome).toContain('/wig-layer/reviews.js');
    expect(chrome).toContain('applyStoreChrome(');
  });

  it('uses accessible SVG stars with gold rated states and transparent unrated states', () => {
    expect(script).toContain('aria-label');
    expect(styles).toContain('.ax-review__star {');
    expect(styles).toContain('fill: transparent');
    expect(styles).toContain('.ax-review__star.is-rated');
    expect(styles).toContain('#D5A33D');
  });

  it('uses its own responsive container rather than a template-specific container class', () => {
    expect(script).toContain('ax-reviews__inner');
    expect(styles).toContain('.ax-reviews__inner');
    expect(styles).toContain('grid-template-columns: 1fr');
  });
});
