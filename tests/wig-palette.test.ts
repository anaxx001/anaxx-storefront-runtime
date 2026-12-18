import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  TEMPLATE_PALETTE,
  derivePalette,
  needsPaletteLayer,
  paletteLayerCss,
} from '../src/wig/palette';
import { injectLayer, wigRoute } from '../src/wig/serve';
import { contrast } from '../src/lib/theme';

/** The store from the live incident: its own black ink, pink cream, plum accent. */
const AJEH = { ink: '#000000', cream: '#fcf4f8', accent: '#a04c79', template: 'wig-master' };

/** A preset store: it already renders the palette it was designed with. */
const PRESET = { preset: 'sand-espresso', template: 'wig' };

function templateRoot(): string {
  const css = readFileSync('public/wig-growth/assets/base.css', 'utf8');
  const start = css.indexOf(':root{');
  return css.slice(start, css.indexOf('}', start));
}

describe('the palette layer', () => {
  it('holds the template own decorative palette, and the template still says so', () => {
    const root = templateRoot();
    expect(root).toContain(`--espresso: ${TEMPLATE_PALETTE.espresso}`);
    expect(root).toContain(`--espresso-soft: ${TEMPLATE_PALETTE.espressoSoft}`);
    expect(root).toContain(`--ivory: ${TEMPLATE_PALETTE.ivory}`);
    expect(root).toContain(`--champagne: ${TEMPLATE_PALETTE.champagne}`);
    expect(root).toContain(`--champagne-deep: ${TEMPLATE_PALETTE.champagneDeep}`);
    expect(root).toContain(`--rose: ${TEMPLATE_PALETTE.rose}`);
    expect(root).toContain(`--beige: ${TEMPLATE_PALETTE.beige}`);
    expect(root).toContain(`--ink: ${TEMPLATE_PALETTE.ink}`);
    expect(root).toContain(`--ink-muted: ${TEMPLATE_PALETTE.inkMuted}`);
  });

  it('is added for an explicit hex theme and for a preset, and only when there is something to remap', () => {
    expect(needsPaletteLayer(AJEH)).toBe(true);
    // a preset is a real palette source: before this it was skipped, which is why
    // choosing a preset changed nothing on the page
    expect(needsPaletteLayer(PRESET)).toBe(true);
    expect(needsPaletteLayer({ ink: '#000000', cream: '#fcf4f8', accent: '#a04c79' })).toBe(false);

    // a store already on the template's own anchors has nothing to remap, so its
    // page stays byte-identical (the sand-espresso row is exactly this)
    expect(
      needsPaletteLayer({ ink: '#291c1b', cream: '#faf6f0', accent: '#c5a16b', template: 'wig-master' })
    ).toBe(false);
  });

  it('serves the uploaded wordmark treatment even when the store needs no palette remapping', () => {
    const css = paletteLayerCss({
      template: 'wig',
      ink: '#291c1b',
      cream: '#faf6f0',
      accent: '#c5a16b',
      wordmark_image_url: 'https://project.supabase.co/storage/v1/object/public/media/stores/naya/brand/wordmark-123.svg',
    });
    expect(css).toContain('.wordmark__image');
    expect(css).toContain('object-fit:contain');
    expect(css).toContain('max-height:60px');
    expect(css).toContain('flex-direction:row');
    expect(css).toContain('aspect-ratio:auto !important');
    expect(css).toContain('border-radius:0 !important');
    expect(css).toContain('width:auto !important');
    expect(css).toContain('height:60px !important');
    expect(css).toContain('max-width:min(320px,32vw)');
    expect(css).toContain(':has(.wordmark__image)');
    expect(css).toContain('::before, .site-header .wordmark:has(.wordmark__image)::after');
    expect(css).toContain('\n.site-header');
    expect(css).not.toContain('\\n.site-header');
  });

  it('derives every role from the store tokens: accent for gold, ink for dark, cream for light', () => {
    const vars = derivePalette(AJEH);

    // dark roles
    expect(vars['--espresso']).toBe('#000000');
    expect(vars['--ink']).toBe('#000000');
    expect(vars['--ink-muted']).toBe('#494748'); // the template's own 31% step along ink→cream
    expect(vars['--espresso-soft']).not.toBe('#000000'); // held off pure ink, as the template does

    // light roles
    expect(vars['--ivory']).toBe('#fcf4f8');
    expect(vars['--white']).not.toBe(TEMPLATE_PALETTE.white);
    expect(vars['--beige']).not.toBe(TEMPLATE_PALETTE.beige);

    // gold roles → the accent, never the champagne
    expect(vars['--champagne']).toBe('#a04c79');
    expect(vars['--champagne']).not.toBe(TEMPLATE_PALETTE.champagne);
    expect(vars['--champagne-deep']).not.toBe(TEMPLATE_PALETTE.champagneDeep);
    expect(vars['--champagne-deep']).not.toBe(vars['--champagne']); // deep is deeper

    // hairlines and shadows carry the store ink, not the template brown
    expect(vars['--line']).toBe('rgba(0, 0, 0, 0.12)');
    expect(vars['--line-strong']).toBe('rgba(0, 0, 0, 0.24)');
    expect(vars['--line-invert']).toBe('rgba(252, 244, 248, 0.22)');
    expect(vars['--shadow-soft']).toContain('rgba(0, 0, 0, 0.35)');

    // the layering is right: the deep accent keeps the cream legible on it
    expect(contrast(vars['--champagne-deep'] as string, '#fcf4f8')).toBeGreaterThanOrEqual(4.5);
    // and the accent reads as the accent, not as a copy of ink or cream
    expect(contrast(vars['--champagne'] as string, '#000000')).toBeGreaterThan(2);
  });

  it('keeps the template lightness relationships on the store ramp', () => {
    const template = derivePalette(AJEH);
    // ordering dark → light must survive: espresso/ink < ink-muted < beige < ivory
    const lum = (v: string) => contrast(v, '#000000');

    // an ink-muted between ink and cream
    expect(lum(template['--ink-muted'] as string)).toBeGreaterThan(lum('#000000'));
    expect(lum(template['--ink-muted'] as string)).toBeLessThan(lum('#fcf4f8'));
    // beige between ink-muted and ivory
    expect(lum(template['--beige'] as string)).toBeGreaterThan(lum(template['--ink-muted'] as string));
  });

  it('emits one stylesheet that a store page can actually load', () => {
    const css = paletteLayerCss(AJEH);
    expect(css).toBeTruthy();
    expect(css).toContain(':root {');
    expect(css).toContain('--champagne: #a04c79;');
    expect(css).toContain('--ivory: #fcf4f8;');
    expect(css).toContain('--espresso: #000000;');
    // no template gold survives in the sheet
    expect(css!.toLowerCase()).not.toContain(TEMPLATE_PALETTE.champagne);
    expect(css!.toLowerCase()).not.toContain(TEMPLATE_PALETTE.champagneDeep);

    expect(paletteLayerCss(PRESET)).toBeTruthy();
    expect(paletteLayerCss({ ink: '#000' })).toBeNull();
  });

  it('links the layer after the template stylesheets, and only when asked', () => {
    const html = [
      '<html lang="en">',
      '<head>',
      '  <link rel="stylesheet" href="/tpl/ajeh-me/assets/base.css" />',
      '  <link rel="stylesheet" href="/tpl/ajeh-me/assets/boutique.css" />',
      '  <link rel="stylesheet" href="/tpl/ajeh-me/assets/master.css" />',
      '  <title>Hair boutique</title>',
      '</head>',
      '<body></body>',
      '</html>',
    ].join('\n');

    const withPalette = injectLayer(html, '/tpl/ajeh-me', '/tpl/ajeh-me/__layer/palette.css');
    const paletteAt = withPalette.indexOf('/__layer/palette.css');
    expect(paletteAt).toBeGreaterThan(0);
    // after every template sheet, so it wins on source order at equal specificity
    expect(paletteAt).toBeGreaterThan(withPalette.indexOf('/assets/base.css'));
    expect(paletteAt).toBeGreaterThan(withPalette.indexOf('/assets/boutique.css'));
    expect(paletteAt).toBeGreaterThan(withPalette.indexOf('/assets/master.css'));
    // and after the motion layer, which was already the last link
    expect(paletteAt).toBeGreaterThan(withPalette.indexOf('/__layer/pin.css'));
    // The isolated desktop hero component follows the palette so it reads
    // the store's tokens without inheriting any legacy Growth hero selectors.
    expect(withPalette.indexOf('/__layer/growth-desktop-hero.css')).toBeGreaterThan(paletteAt);

    const without = injectLayer(html, '/tpl/velora-hair-growth', null);
    expect(without).not.toContain('palette.css');
    expect(without).toContain('/__layer/motion.css');
    expect(without.indexOf('/__layer/growth-desktop-hero.css')).toBeGreaterThan(without.indexOf('/__layer/pin.css'));
  });

  it('serves the isolated desktop stylesheet from the same mounted layer', async () => {
    const css = readFileSync('public/wig-layer/growth-desktop-hero.css', 'utf8');
    const requests: string[] = [];
    const env = {
      ASSETS: {
        fetch: async (request: Request) => {
          const pathname = new URL(request.url).pathname;
          requests.push(pathname);
          return pathname === '/wig-layer/growth-desktop-hero.css'
            ? new Response(css, { status: 200 })
            : new Response('not found', { status: 404 });
        },
      },
    };
    const url = new URL('https://store.example/tpl/ajeh-me/__layer/growth-desktop-hero.css');
    const response = await wigRoute(new Request(url), url, env);

    expect(response).not.toBeNull();
    expect(response!.status).toBe(200);
    expect(response!.headers.get('content-type')).toBe('text/css; charset=utf-8');
    expect(response!.headers.get('cache-control')).toBe('public, max-age=300');
    expect(response!.headers.get('x-anaxx-layer')).toBe('wig-motion');
    expect(await response!.text()).toBe(css);
    expect(requests).toEqual(['/wig-layer/growth-desktop-hero.css']);
  });

  it('gives a preset store a layer, so the preset choice reaches the page', () => {
    expect(needsPaletteLayer(PRESET)).toBe(true);
    const sheet = paletteLayerCss(PRESET);
    expect(sheet).toBeTruthy();
    const accentLine = sheet!.split('\n').find((l) => l.includes('--champagne:'))!;
    expect(accentLine).toBeTruthy();
    // sand-espresso resolves to its own cocoa/gold, not the template's champagne
    expect(accentLine.toLowerCase()).not.toContain(TEMPLATE_PALETTE.champagne);
    expect(sheet!.toLowerCase()).not.toContain(TEMPLATE_PALETTE.champagne);
  });
  
  it('hides disabled trust points without changing the remaining copy', () => {
    const css = paletteLayerCss({ benefit3_enabled: false });
    expect(css).toContain('.marquee__track > ul > li:nth-child(3) { display:none !important; }');
    expect(css).not.toContain('nth-child(1)');
    expect(css).not.toContain('nth-child(2)');
    expect(css).not.toContain('nth-child(4)');
  });

});
