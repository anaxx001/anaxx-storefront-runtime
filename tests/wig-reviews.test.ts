import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const script = readFileSync(resolve(process.cwd(), 'public/wig-layer/reviews.js'), 'utf8');
const styles = readFileSync(resolve(process.cwd(), 'public/wig-layer/reviews.css'), 'utf8');

describe('Wig Growth customer review layer', () => {
  it('ships valid standalone JavaScript and mounts only on the home page', () => {
    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain('#root .home-note');
    expect(script).toContain('/__layer/reviews.json');
  });

  it('uses accessible SVG stars with gold rated states and transparent unrated states', () => {
    expect(script).toContain('aria-label');
    expect(styles).toContain('.ax-review__star {');
    expect(styles).toContain('fill: transparent');
    expect(styles).toContain('.ax-review__star.is-rated');
    expect(styles).toContain('#D5A33D');
  });
});
