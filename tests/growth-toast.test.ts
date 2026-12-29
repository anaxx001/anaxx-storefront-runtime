/**
 * Growth storefront toast: the bundle in public/wig-growth is the shipped file
 * (it is copied verbatim, not compiled), so these assertions check the actual
 * served source and the stylesheet that ships with it.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const growth = readFileSync('public/wig-growth/app/growth.js', 'utf8');
const css = readFileSync('public/wig-growth/assets/base.css', 'utf8');

describe('growth cart toast', () => {
  it('is a polite live region that names the product', () => {
    expect(growth).toContain('role: "status"');
    expect(growth).toContain('"aria-live": "polite"');
    expect(growth).toContain('toast__name');
  });

  it('says whether a line was added or a quantity went up', () => {
    // the add path compares the incoming key against what is already in the bag
    expect(growth).toContain('increased:');
    expect(growth).toContain('quantity');
    expect(growth).toContain('added to your bag');
    expect(growth).toMatch(/quantity \$\{/);
  });

  it('carries the chosen options and a View bag action that opens the cart', () => {
    expect(growth).toContain('toast__opt');
    expect(growth).toContain('View bag');
    expect(growth).toContain('dismissToast');
    expect(growth).toContain('openCart');
  });

  it('keeps the action tappable only while the pill is showing', () => {
    expect(css).toContain('.toast__action{');
    expect(css).toContain('.toast:not(.is-visible){pointer-events:none}');
  });

  it('restarts its own timer instead of leaving a stale one', () => {
    expect(growth).toContain('window.clearTimeout(p.current)');
    expect(growth).toContain('p.current = window.setTimeout(() => h(null), 3200)');
    expect(growth).toContain('(h(null), window.clearTimeout(p.current));');
  });
});
