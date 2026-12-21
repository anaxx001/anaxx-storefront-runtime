import { describe, expect, it } from 'vitest';
import { applyHeroImage } from '../src/wig/hero-image';

const THEME = JSON.stringify({ hero_image_url: 'https://cdn.example.com/up/hero-real.jpg' });

describe('skincare hero substitution after the asset mount rewrite', () => {
  it('replaces the sample hero that already carries the growth mount prefix', () => {
    const served = `<img class="hero__media-img" src="/tpl-skin/acme/images/hero.jpg" />`;
    const out = applyHeroImage(served, 'skin-growth', THEME);
    expect(out).toContain('https://cdn.example.com/up/hero-real.jpg');
    expect(out).not.toContain('/images/hero.jpg');
    // the value is the only URL left, never a doubled path
    expect(out.match(/https:\/\//g)?.length).toBe(1);
  });

  it('handles the preview asset mount too', () => {
    const served = 'src="/tpl-skin/acme/p/images/hero.jpg"';
    expect(applyHeroImage(served, 'skin-growth', THEME)).toContain('hero-real.jpg');
  });

  it('replaces an untouched relative sample', () => {
    expect(applyHeroImage('src="hero.jpg"', 'skin-starter', THEME)).toContain('hero-real.jpg');
  });

  it('leaves the template art alone when the store uploaded nothing', () => {
    const out = applyHeroImage('src="/tpl-skin/acme/images/hero.jpg"', 'skin-growth', '{}');
    expect(out).toContain('/tpl-skin/acme/images/hero.jpg');
  });
});
