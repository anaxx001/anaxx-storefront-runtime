import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildViewModel } from '../src/lib/view-model';
import { hero } from '../src/render/markup';
import { heroDesktopCssFor, heroDesktopImageFor, heroDesktopPositionFor, heroImagesFor, heroMobileImageFor } from '../src/wig/hero-image';
import type { Product, Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

const store = (theme: Record<string, string>): Store => ({
  id: 'hero-store',
  name: 'Example Studio',
  slug: 'example-studio',
  tagline: 'Hair and beauty',
  logo_url: null,
  theme,
  currency: 'NGN',
  whatsapp_number: '2348012345678',
  status: 'live',
  tier: 'growth',
});

const product = (image: string): Product => ({
  id: 'p-1',
  name: 'Signature piece',
  description: 'A product description.',
  price: 45000,
  price_was: null,
  currency: 'NGN',
  category: 'Featured',
  image_url: image,
  images: null,
  stock_status: 'in_stock',
  sort_order: 1,
});

const resolution: Resolution = {
  slug: 'example-studio',
  source: 'path',
  preview: false,
  tierOverride: null,
  host: 'anaxx-storefront-preview.pages.dev',
  malformed: false,
  reason: null,
};

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');

describe('transparent hero cutout', () => {
  it('resolves three independent hero uploads while preserving the legacy single-image fallback', () => {
    expect(heroImagesFor({
      hero_image_left_url: 'https://cdn.example.test/left.jpg',
      hero_image_center_url: 'https://cdn.example.test/center.jpg',
      hero_image_right_url: 'https://cdn.example.test/right.jpg',
      hero_image_url: 'https://cdn.example.test/legacy.jpg',
    })).toEqual({
      left: 'https://cdn.example.test/left.jpg',
      center: 'https://cdn.example.test/center.jpg',
      right: 'https://cdn.example.test/right.jpg',
    });
    expect(heroImagesFor({ hero_image_url: 'https://cdn.example.test/legacy.jpg' })).toEqual({
      left: '',
      center: 'https://cdn.example.test/legacy.jpg',
      right: '',
    });
    expect(heroImagesFor({ hero_image_left_url: '//bad.example/image.jpg' })).toEqual({
      left: '',
      center: '',
      right: '',
    });
  });

  it('uses the same PNG hero asset in a theme-aware split composition across standard themes', () => {
    const theme = { preset: 'ivory-bronze', hero_image_url: 'https://cdn.example.test/cutout.png' };
    const vm = buildViewModel(store(theme), [product('https://cdn.example.test/product.jpg')], { resolution });
    const html = hero(vm);
    expect(html).toContain('hero--cutout');
    expect(html).toContain('data-hero-cutout="1"');
    expect(html).toContain('https://cdn.example.test/cutout.png');
    expect(html).toContain('hero__actions');
    expect(html).toContain('WhatsApp');
  });

  it('renders the dedicated desktop hero for every palette and standard template marker', () => {
    const palettes = ['ivory-bronze', 'navy-amber', 'forest-cream', 'plum-rose', 'charcoal-gold', 'sand-espresso', 'slate-mist'];
    const templates = ['', 'wig-starter', 'wig', 'skin-growth', 'skin-starter'];
    for (const preset of palettes) {
      for (const template of templates) {
        for (const layout of ['split', 'bleed', 'plain']) {
          const theme = {
            preset,
            template,
            layout,
            hero_image_url: 'https://cdn.example.test/fallback.jpg',
            hero_mobile_image_url: 'https://cdn.example.test/mobile.jpg',
            hero_desktop_image_url: 'https://cdn.example.test/desktop.jpg',
            hero_desktop_image_position: '65% 50%',
          };
          const vm = buildViewModel(store(theme), [product('https://cdn.example.test/product.jpg')], { resolution });
          const html = hero(vm);
          expect(vm.hero.mobileImage).toBe('https://cdn.example.test/mobile.jpg');
          expect(vm.hero.desktopImage).toBe('https://cdn.example.test/desktop.jpg');
          expect(html).toContain('<source media="(min-width: 900px)" srcset="https://cdn.example.test/desktop.jpg">');
          expect(html).toContain('<source media="(max-width: 899px)" srcset="https://cdn.example.test/mobile.jpg">');
          expect(html).toContain('src="https://cdn.example.test/fallback.jpg"');
          expect(html).toContain('--hero-desktop-position:65% 50%');
        }
      }
    }
  });

  it('does not apply the cutout treatment to ordinary JPG hero uploads', () => {
    const theme = { preset: 'ivory-bronze', hero_image_url: 'https://cdn.example.test/campaign.jpg' };
    const vm = buildViewModel(store(theme), [product('https://cdn.example.test/product.jpg')], { resolution });
    const html = hero(vm);
    expect(html).toContain('hero--bleed');
    expect(html).not.toContain('hero--cutout');
  });

  it('keeps copy and CTAs above the transparent image and left aligned on mobile', () => {
    const css = read('src/styles/app.css');
    const block = css.slice(css.indexOf('/* ── owner-selected transparent hero cutout'), css.length);
    expect(block).toContain('object-fit: contain');
    expect(block).toContain('object-position: right bottom');
    expect(block).toContain('justify-content: flex-start');
    expect(block).toContain('@media (max-width: 899px)');
    expect(block).toContain('width: min(70%, 560px)');
  });

  it('adds the matching composition to wig and skincare template pipelines without editing their vendor trees', () => {
    const wigLayer = read('public/wig-layer/motion.css');
    const skinGrowth = read('src/wig/skin.ts');
    const skinStarter = read('src/wig/skin-starter.ts');
    expect(wigLayer).toContain('html.anaxx-m:has(.hero__media img[src*=".png"])');
    expect(skinGrowth).toContain('SKIN_HERO_CUTOUT_CSS');
    expect(skinStarter).toContain('SKIN_HERO_CUTOUT_CSS');
  });

  it('uses a composed desktop grid and a text-first portrait card on mobile', () => {
    const css = read('public/wig-growth/assets/master.css');
    expect(css).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)');
    expect(css).toContain('max-height: 560px');
    expect(css).toContain('aspect-ratio: 4 / 5');
    expect(css).toContain('object-position: 50% 20%');
    expect(css).toContain('flex-direction: column');
    expect(css).toContain('padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px))');
    const pages = read('public/wig-growth/app/pages.js');
    expect(pages).toContain('hero.description');
    expect(pages).toContain('hero.button');
    expect(pages).toContain('hero.image');
  });


  it('keeps legacy gallery data for the original mobile component', () => {
    const css = read('public/wig-growth/assets/master.css');
    expect(css).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))');
    expect(css).toContain('.hero__frame--center');
    const mobileHeroImageRule = css.slice(css.lastIndexOf('.hero__frame--center img'));
    expect(mobileHeroImageRule).toContain('object-fit: cover');
    expect(mobileHeroImageRule).toContain('object-position: center 32%');
    expect(css).toContain('grid-template-columns: repeat(4, minmax(0, 1fr))');
    expect(css).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
    const pages = read('public/wig-growth/app/pages.js');
    const mobile = pages.slice(pages.indexOf('function GrowthGalleryHero'), pages.indexOf('function Home()'));
    expect(mobile).toContain('heroFrames.map');
    expect(mobile).toContain('"hero__gallery"');
    expect(mobile).toContain('"hero__frame hero__frame--" + side');
    expect(mobile).toContain('style: { objectPosition: "center" }');
    expect(pages).toContain('heroImages.left');
    expect(pages).toContain('heroImages.center');
    expect(pages).toContain('heroImages.right');
    expect(pages).not.toContain('hero__product-panel');
    expect(pages).toContain('"hero-trust"');
    expect(pages).not.toContain('"marquee hero-trust"');
    expect(pages.indexOf('"hero-trust"')).toBeLessThan(pages.indexOf('h(CategoryRow)'));
  });

  it('ports the desktop hero with a fully contained portrait and ambient backdrop, without touching mobile', () => {
    const pages = read('public/wig-growth/app/pages.js');
    const desktop = pages.slice(pages.indexOf('function GrowthDesktopHero'), pages.indexOf('function GrowthGalleryHero'));
    expect(desktop).toContain('src: portraitImage');
    expect(desktop).toContain('className: "growth-desktop-hero__backdrop"');
    expect(desktop).toContain('className: "growth-desktop-hero__portrait"');
    expect(desktop).toContain('className: "growth-desktop-hero__image"');
    expect(desktop).toContain('alt: ""');
    expect(desktop).toContain('"aria-hidden": "true"');
    expect(desktop).toContain('style: { objectPosition: hero.position }');
    expect(desktop).toContain('onLoad: () => setPortraitLoaded(true)');
    expect(desktop).toContain('hero.eyebrow');
    expect(desktop).toContain('hero.description');
    expect(desktop).toContain('hero.button');
    expect(desktop).not.toContain('heroImages');
    expect(desktop).not.toContain('hero__gallery');
    expect(pages).toContain('"(min-width: 900px)"');
    expect(pages).toContain('h(GrowthDesktopHero, { hero, benefits })');
    expect(pages).toContain('h(GrowthGalleryHero, { hero, heroFrames })');

    const css = read('public/wig-layer/growth-desktop-hero.css');
    expect(css).toContain('@media (min-width:900px)');
    expect(css).toContain('min-height:min(calc(100svh - var(--header-h) - var(--announce-h)),900px)');
    expect(css).toContain('max-height:940px');
    expect(css).toContain('.growth-desktop-hero__image{');
    expect(css).toContain('object-fit:contain;object-position:right center');
    expect(css).toContain('max-width:min(38vw,560px)');
    expect(css).toContain('.growth-desktop-hero__backdrop{');
    expect(css).toContain('filter:blur(42px) saturate(.72)');
    expect(css).toContain('filter:drop-shadow(0 22px 28px rgba(20,13,12,.32))');
    expect(css).toContain('radial-gradient(ellipse at 78% 40%');
    expect(css).toContain('padding-top:clamp(4rem,22vh,9rem)');
    expect(css).toContain('padding-bottom:clamp(1.5rem,4vh,2.5rem)');
    expect(css).toContain('font-size:clamp(3.4rem,7vw,5.4rem)');
    expect(css).toContain('linear-gradient(90deg,#140d0cd9');
    expect(css).toContain('linear-gradient(180deg,#140d0c26');
    expect(css).toContain('.growth-desktop-hero + .hero-trust{position:relative;inset:auto;');
    expect(css).toContain('grid-template-columns:repeat(4,minmax(0,1fr))');
    expect(css).toContain('min-height:84px;height:auto;');
    expect(css).toContain('@keyframes growth-desktop-hero-scroll-pulse');
    expect(css).not.toContain('!important');
    expect(css).not.toContain('@media (max-width:');
    expect(read('public/wig-layer/motion.css')).not.toContain('/* Wig Growth desktop hero:');

    const motion = read('public/wig-layer/motion.js');
    expect(motion).toContain('document.querySelector(".hero,.growth-desktop-hero")');
    expect(motion).toContain('current === heroNode');
    expect(motion).toContain('current.querySelectorAll(parts[i])');
  });

  it('adds an optional fixed 16:9 wide-desktop banner without changing the mobile or fallback hero', () => {
    expect(heroDesktopImageFor({
      hero_desktop_image_url: 'https://cdn.example.test/desktop.png',
    })).toBe('https://cdn.example.test/desktop.png');
    expect(heroDesktopImageFor({ hero_desktop_image_url: '//bad.example.test/desktop.png' })).toBe('');
    expect(heroDesktopImageFor({ hero_desktop_image_url: 'https://cdn.example.test/bad image.png' })).toBe('');
    expect(heroDesktopPositionFor({ hero_desktop_image_position: '65% 50%' })).toBe('65% 50%');
    expect(heroMobileImageFor({ hero_mobile_image_url: 'https://cdn.example.test/mobile.jpg' })).toBe('https://cdn.example.test/mobile.jpg');
    expect(heroMobileImageFor({ hero_mobile_image_url: '//bad.example.test/mobile.jpg' })).toBe('');
    expect(heroDesktopPositionFor({ hero_desktop_image_position: 'url(javascript:alert(1))' })).toBe('50% 50%');
    const desktopCss = heroDesktopCssFor({ hero_desktop_image_url: 'https://cdn.example.test/desktop-banner.jpg', hero_desktop_image_position: '65% 50%' });
    expect(desktopCss).toContain('@media (min-width: 900px)');
    expect(desktopCss).toContain('content: url("https://cdn.example.test/desktop-banner.jpg")');
    expect(desktopCss).toContain('object-position: 65% 50%');
    expect(heroDesktopCssFor({})).toBe('');

    const pages = read('public/wig-growth/app/pages.js');
    const desktop = pages.slice(pages.indexOf('function GrowthDesktopHero'), pages.indexOf('function GrowthGalleryHero'));
    expect(desktop).toContain('useGrowthDesktopHero("(min-width: 900px)")');
    expect(desktop).toContain('const banner = wideDesktop && Boolean(hero.desktopImage)');
    expect(desktop).toContain('src: hero.desktopImage');
    expect(desktop).toContain('className: "growth-desktop-hero__banner-image"');
    expect(desktop).toContain('style: { objectPosition: hero.desktopPosition }');
    expect(desktop).toContain('onLoad: () => setBannerLoaded(true)');
    expect(desktop).toContain('src: portraitImage');
    const mobile = pages.slice(pages.indexOf('function GrowthGalleryHero'), pages.indexOf('function Home()'));
    expect(mobile).not.toContain('desktopImage');
    expect(mobile).not.toContain('growth-desktop-hero__banner');

    const css = read('public/wig-layer/growth-desktop-hero.css');
    expect(css).toContain('.growth-desktop-hero--banner{display:flex;aspect-ratio:16/9;');
    expect(css).toContain('.growth-desktop-hero__banner-image{');
    expect(css).toContain('object-fit:cover;object-position:center');
    expect(css).toContain('.growth-desktop-hero--banner.is-loaded .growth-desktop-hero__banner-image');
    expect(css).not.toContain('.growth-desktop-hero--banner .growth-desktop-hero__backdrop');
    const model = read('public/wig-growth/app/model.js');
    expect(model).toContain('safeUrl(store.hero.desktopImage)');
    expect(model).toContain('heroPositions.has(store.hero.desktopPosition)');
  });

  it('uses the requested reference trust icon sequence', () => {
    const growth = read('public/wig-growth/app/growth.js');
    expect(growth).toContain('s.jsx(Is, e)');
    expect(growth).toContain('M12 21s7-3.5 7-9V5l-7-2-7 2v7c0 5.5 7 9 7 9z');
    expect(growth).toContain('s.jsx(Truck, e)');
    expect(growth).toContain('M3 9h18M7 15h4');
  });

});