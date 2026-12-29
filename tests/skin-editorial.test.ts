import { describe, expect, it } from 'vitest';
import { applyDecorativeImages } from '../src/wig/hero-image';
import { SKIN_EDITORIAL_CSS } from '../src/wig/skin-editorial';

describe('skincare decorative image slots', () => {
  it('removes template sample photography when a store has no editable image saved', () => {
    const source = [
      'promo:"/tpl-skin/demo-shop/images/promo.jpg"',
      'story:"/tpl-skin/demo-shop/images/story.jpg"',
      'ritual:"/tpl-skin/demo-shop/images/ritual.jpg"',
    ].join(',');
    const result = applyDecorativeImages(source, 'skin-growth', { template: 'skin-growth' });
    expect(result).toContain('promo:""');
    expect(result).toContain('story:""');
    expect(result).toContain('ritual:""');
    expect(result).not.toContain('/images/promo.jpg');
    expect(result).not.toContain('/images/story.jpg');
    expect(result).not.toContain('/images/ritual.jpg');
  });

  it('keeps only the explicitly uploaded image and leaves other slots empty', () => {
    const source = 'promo:"/tpl-skin/demo-shop/images/promo.jpg",story:"/tpl-skin/demo-shop/images/story.jpg"';
    const result = applyDecorativeImages(source, 'skin-growth', {
      template: 'skin-growth',
      decorative_images: { promo: 'https://cdn.example.test/promo.jpg' },
    });
    expect(result).toContain('promo:"https://cdn.example.test/promo.jpg"');
    expect(result).toContain('story:""');
  });

  it('clears starter decorative images in the same way', () => {
    const source = 'promo:"/tpl-skin-starter/demo-shop/images/promo.jpg",ritual:"/tpl-skin-starter/demo-shop/images/ritual.jpg"';
    const result = applyDecorativeImages(source, 'skin-starter', { template: 'skin-starter' });
    expect(result).toContain('promo:""');
    expect(result).toContain('ritual:""');
  });
});

describe('skincare editorial media cleanup', () => {
  it('collapses empty image frames instead of leaving beige placeholders', () => {
    expect(SKIN_EDITORIAL_CSS).toContain('img[src=""] { display: none');
    expect(SKIN_EDITORIAL_CSS).toContain('.promo-banner__grid:has(.promo-banner__img[src=""])');
    expect(SKIN_EDITORIAL_CSS).toContain('.story-layout:has(.story-layout__img[src=""])');
  });
});
