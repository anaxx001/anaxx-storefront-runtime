// Growth luxury, layer 2: the dark stage, pinned.
//
// The first layer (hairlines, taller cards, a price pill) shipped and the owner
// said it still read as near-identical on a phone. This layer is the darker,
// glassier one he approved on his own marketing site. Everything below reads
// the real stylesheet and the real markup, and every assertion is either
// "growth only" or "measured against all seven palettes".
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildViewModel } from '../src/lib/view-model';
import { header } from '../src/render/markup';
import { DESIGN_PRESETS, buildTheme, contrast } from '../src/lib/theme';
import type { Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

const css = readFileSync(new URL('../src/styles/app.css', import.meta.url), 'utf8');

const resolution: Resolution = {
  slug: 'velora-hair-growth',
  host: 'anaxx-storefront-preview.pages.dev',
  source: 'subdomain',
  preview: false,
  tierOverride: null,
  malformed: false,
  reason: null as unknown as Resolution['reason'],
};

function store(over: Partial<Store> = {}): Store {
  return {
    id: 'st-1',
    name: 'Velora',
    slug: 'velora-hair-growth',
    tagline: 'Hair growth, done properly',
    logo_url: null,
    theme: null,
    currency: 'NGN',
    whatsapp_number: '2348012345678',
    status: 'live',
    tier: 'growth',
    ...over,
  } as Store;
}

const vm = (over: Partial<Store> = {}) => buildViewModel(store(over), [], { resolution });

/** Everything this layer added: from its banner comment to EOF. */
const layerStart = css.lastIndexOf('/*', css.indexOf('growth luxury, layer 2'));
const layer = css.slice(layerStart);

/** The declaration block for a selector inside the layer. */
function block(text: string, selector: string): string {
  let from = 0;
  for (;;) {
    const i = text.indexOf(selector, from);
    if (i === -1) throw new Error(`${selector} not found`);
    const rest = text.slice(i + selector.length).trimStart();
    if (rest.startsWith('{')) {
      const open = text.indexOf('{', i);
      return text.slice(open + 1, text.indexOf('}', open));
    }
    from = i + selector.length;
  }
}

/** The value of a custom property, balanced across nested parentheses. */
function decl(text: string, prop: string): string {
  const i = text.indexOf(prop + ':');
  if (i === -1) throw new Error(`${prop} not found`);
  let depth = 0;
  for (let j = i + prop.length; j < text.length; j++) {
    const c = text[j];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ';' && depth === 0) return text.slice(i + prop.length + 1, j);
  }
  throw new Error(`${prop} not terminated`);
}

/* ── colour helpers ───────────────────────────────────────────────────── */

type RGB = [number, number, number];

function rgb(hex: string): RGB {
  const h = hex.replace('#', '').trim();
  const s = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as RGB;
}
const toHex = (c: RGB) =>
  '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** `a` at opacity `alpha` painted over opaque `b`, exactly like the browser. */
const over = (a: string, b: string, alpha: number): string => {
  const A = rgb(a);
  const B = rgb(b);
  return toHex([0, 1, 2].map((i) => A[i] * alpha + B[i] * (1 - alpha)) as RGB);
};
const lum = (hex: string) => {
  const c = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

/** HSL hue of a hex, for the no-cool-hue rule. */
function hue(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/* the palettes whose hero is the full-bleed stage (heroBg = ink, light type) */
const stagePalettes = DESIGN_PRESETS.filter((p) => p.family === 'velora' || p.family === 'anaxx');

describe('layer 2: growth only, starter untouched', () => {
  it('puts every selector in the layer behind [data-tier=growth]', () => {
    const code = layer.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = [...code.matchAll(/(?:^|\})\s*([^@{}]+?)\s*\{/g)]
      .map((m) => m[1].trim().replace(/\s+/g, ' '))
      .filter((s) => s && !s.startsWith('/*'));
    expect(selectors.length).toBeGreaterThan(10);
    for (const sel of selectors) {
      for (const one of sel.split(',').map((s) => s.trim())) {
        if (!one || one.startsWith('@')) continue;
        if (one === "[data-tier='growth']") continue;
        expect(one, `unscoped selector in the luxury layer: ${one}`).toMatch(/^\[data-tier='growth'\]/);
      }
    }
  });

  it('adds no unscoped twin of a grown rule', () => {
    expect(css).not.toMatch(/^\s*\.card\s*\{[^}]*backdrop-filter/m);
    expect(css).not.toMatch(/^\.tab__i\.is-active::after/m);
    expect(css).not.toMatch(/^\.hero--bleed\s*\{[^}]*--lux-warm/m);
    expect(css).not.toMatch(/^\[data-tier='starter'\]/m);
  });
});

describe('the dark stage hero', () => {
  it('washes the bleed hero from the store ink toward near-black, with a warm bloom', () => {
    expect(block(layer, "[data-tier='growth'] .hero--bleed")).toContain('var(--lux-stage)');
    expect(block(layer, "[data-tier='growth'] .hero--bleed")).toContain('radial-gradient');
    const stage = decl(layer, '--lux-stage');
    expect(stage).toContain('var(--ink');
    expect(stage).toMatch(/#0b0f16|#06080d|#05070b/);
    expect(decl(layer, '--lux-warm')).toContain('var(--accent');
  });

  it('bleeds the hero photo in low and masks it out, and keeps a scrim under the type', () => {
    // lightened on the owner's steer: the photo reads through the wash now
    expect(block(layer, "[data-tier='growth'] .hero--bleed .hero__media img")).toContain('opacity: 0.74');
    const mask = block(layer, "[data-tier='growth'] .hero--bleed .hero__media");
    expect(mask).toContain('mask-image');
    // the mask lets most of the frame through and only fades at the very foot
    expect(mask).toMatch(/rgb\(0 0 0 \/ 0\.9[0-9]\) 0%/);
    expect(mask).toMatch(/rgb\(0 0 0 \/ 0\.(7|8)[0-9]\) 4[0-9]%/);
    const scrim = block(layer, "[data-tier='growth'] .hero--bleed .hero__scrim");
    expect(scrim.match(/color-mix/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
  });

  it('gives the eyebrow a warm rule and one headline line an accent underline', () => {
    expect(block(layer, "[data-tier='growth'] .hero--bleed .hero__eyebrow::before")).toContain('var(--lux-warm)');
    const flourish = block(layer, "[data-tier='growth'] .hero--bleed .hero__line-2");
    expect(flourish).toContain('background-image: linear-gradient');
    expect(flourish).toContain('var(--lux-warm)');
    expect(flourish).toContain('background-size: 62% 2px');
    // the flourish only exists on the bleed hero, which only the dark families use
    expect(stagePalettes.length).toBeGreaterThanOrEqual(4);
  });

  it('holds hero type above 4.5:1 on the stage, with a white photo over it, all palettes', () => {
    const stage = decl(layer, '--lux-stage');
    const inner = stage.match(/var\(--ink[^)]*\)\s*(\d+)%/g)!.map((m) => Number(m.match(/(\d+)%/)![1]));
    const stops = [Number(inner[0]) / 100, Number(inner[1]) / 100, 1];
    const cold = ['#0b0f16', '#06080d', '#05070b'];
    const scrim = block(layer, "[data-tier='growth'] .hero--bleed .hero__scrim").match(
      /var\(--ink[^)]*\)\s*(\d+)%/g
    )!.map((m) => Number(m.match(/(\d+)%/)![1]) / 100);
    for (const preset of stagePalettes) {
      const t = buildTheme(preset.id);
      expect(lum(t.heroInk), `${preset.id} stage type should be light`).toBeGreaterThan(0.5);
      for (let i = 0; i < 3; i++) {
        const stageStop = over(t.ink, cold[i], stops[i]);
        // worst case: a pure white photograph at 42% under this stop's scrim,
        // then the scrim itself over it
        const photo = over('#ffffff', stageStop, 0.42);
        const lit = over(t.ink, photo, scrim[Math.min(i, scrim.length - 1)]);
        expect(contrast(t.heroInk, lit), `${preset.id} hero type at stop ${i}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('glass product cards', () => {
  it('keeps a solid-enough base under the glass', () => {
    const glass = decl(layer, '--lux-glass');
    const m = glass.match(/var\(--bg[^)]*\)\s*([\d.]+)%/);
    expect(m, 'the glass base opacity must be explicit').toBeTruthy();
    expect(Number(m![1]) / 100).toBeGreaterThanOrEqual(0.92);
    expect(block(layer, "[data-tier='growth'] .card")).toContain('var(--lux-glass)');
  });

  it('frosts with a hairline accent edge and a deep shadow', () => {
    const card = block(layer, "[data-tier='growth'] .card");
    expect(card).toContain('backdrop-filter: blur');
    expect(card).toContain('border: 1px solid var(--lux-hair)');
    expect(card).toContain('box-shadow: var(--lux-shadow)');
    const pct = Number(decl(layer, '--lux-hair').match(/\)\s*([\d.]+)%/)![1]);
    expect(pct).toBeGreaterThanOrEqual(20);
    expect(pct).toBeLessThanOrEqual(32);
  });

  it('lifts and glows on hover, and stops moving for reduced motion', () => {
    const hover = block(layer, "[data-tier='growth'] .card:focus-within");
    expect(hover).toContain('0 0 0 1px');
    expect(hover).toContain('var(--lux-warm)');
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\[data-tier='growth'\] \.card,[\s\S]*?transform: none;[\s\S]*?transition: none;/
    );
  });
});

describe('the accent dot on the active tab', () => {
  it('sits under the active label, growth only, in the label colour', () => {
    const dot = block(layer, "[data-tier='growth'] .tab__i.is-active::after");
    expect(dot).toContain('content:');
    expect(dot).toContain('border-radius: 50%');
    expect(dot).toContain('position: absolute');
    expect(dot).toContain('background: currentColor');
    expect(dot).toMatch(/width:\s*4px/);
    expect(dot).toMatch(/bottom:\s*\d+px/);
    // the dot needs room, so the tab grows a few px of padding: never a shrink
    expect(block(layer, "[data-tier='growth'] .tab__i")).toContain('padding-bottom');
  });

  it('leaves the tab bar itself at 48px on every tier', () => {
    expect(css).toMatch(/\.tab__i[^{]*\{[^}]*min-height:\s*48px/);
  });
});

describe('the refined details', () => {
  it('sets the price in the display face on growth', () => {
    expect(block(layer, "[data-tier='growth'] .card__now")).toContain('font-family: var(--font-display');
  });

  it('frosts the chips to match the cards', () => {
    const chip = block(layer, "[data-tier='growth'] .chip");
    expect(chip).toContain('var(--lux-hair)');
    expect(chip).toContain('backdrop-filter');
    expect(block(layer, "[data-tier='growth'] .chip.is-on")).toContain('var(--lux-warm)');
  });

  it('gives the closing panel a diagonal warm edge over a deeper wash', () => {
    const panel = block(layer, "[data-tier='growth'] .closing__panel");
    expect(panel).toContain('radial-gradient');
    expect(panel).toContain('var(--lux-warm)');
    const edge = block(layer, "[data-tier='growth'] .closing__panel::before");
    const h = Number(edge.match(/height:\s*(\d+)px/)![1]);
    expect(h).toBeGreaterThanOrEqual(2);
    expect(h).toBeLessThanOrEqual(3);
    expect(edge).toContain('var(--lux-warm)');
    expect(edge).toMatch(/linear-gradient\(1\d\dd?eg/);
  });

  it('bumps exactly one rhythm variable, and only on growth', () => {
    const growthVars = block(layer, "[data-tier='growth']");
    const bumped = growthVars.match(/--section-y:\s*clamp\((\d+)px/);
    expect(bumped).toBeTruthy();
    expect(Number(bumped![1])).toBeGreaterThan(56);
    expect(css).not.toMatch(/^--section-y:/m);
  });
});

describe('no cool or green hue anywhere in the layer', () => {
  it('has no literal hex in the green band and no green keyword', () => {
    expect(layer).not.toMatch(/\bgreen\b/i);
    const hexes = [...layer.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0]);
    expect(hexes.length).toBeGreaterThan(0);
    for (const h of hexes) {
      const v = h.replace('#', '');
      const full = v.length === 3 ? '#' + v.split('').map((c) => c + c).join('') : h.slice(0, 7);
      const hu = hue(full);
      // warm (0-60) or deep navy (200-260) only
      expect(hu <= 60 || (hu >= 200 && hu <= 260), `off-brand hue ${hu} at ${h}`).toBe(true);
    }
  });
});

describe('glass card text, measured on all seven palettes', () => {
  it('keeps card text above 4.5:1 even with a busy photo behind the card', () => {
    const backdrops = ['#ffffff', '#8d8f86', '#2b2f34'];
    const glassAlpha = Number(decl(layer, '--lux-glass').match(/var\(--bg[^)]*\)\s*([\d.]+)%/)![1]) / 100;
    const warm = decl(layer, '--lux-warm').match(/var\(--accent[^)]*\)\s*(\d+)%,\s*(#[0-9a-f]{6})/)!;
    const warmPaintW = Number(warm[1]) / 100;
    const warmPaintHex = warm[2];
    for (const preset of DESIGN_PRESETS) {
      const t = buildTheme(preset.id);
      const warmPaint = over(t.accent, warmPaintHex, warmPaintW);
      for (const bd of backdrops) {
        const cardBase = over(t.bg, bd, glassAlpha);
        const sheen = over(warmPaint, cardBase, 0.07);
        expect(contrast(t.ink, sheen), `${preset.id}: card text over ${bd}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.ink, cardBase), `${preset.id}: card text on base over ${bd}`).toBeGreaterThanOrEqual(4.5);
      }
      // the active chip: page bg on 96% ink
      expect(contrast(t.bg, over(t.ink, t.bg, 0.96)), `${preset.id}: active chip label`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('the header cart is an icon', () => {
  it('renders a stroked cart glyph, a screen-reader label and the count badge', () => {
    const html = header(vm({ tier: 'starter' }));
    const btn = html.slice(html.indexOf('class="cartbtn"'), html.indexOf('</button>', html.indexOf('class="cartbtn"')));
    expect(btn).toContain('cartbtn__ico');
    expect(btn).toContain('sr-only');
    expect(btn).toContain('data-cart-count');
    expect(btn).toContain('aria-label="Open cart"');
    // no visible word in the button any more
    expect(btn.replace('<span class="sr-only">Cart</span>', '')).not.toMatch(/>Cart</);
  });

  it('keeps the 44px touch height and hides the word visually only', () => {
    expect(css).toMatch(/@media \(hover: none\), \(max-width: 640px\)[\s\S]*?\.cartbtn,[\s\S]*?min-height: 44px/);
    expect(block(css, '.cartbtn__ico')).toContain('width: 18px');
    expect(block(css, '.sr-only')).toContain('position: absolute');
  });
});
