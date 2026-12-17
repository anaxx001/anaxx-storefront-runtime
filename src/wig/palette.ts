/**
 * The palette layer: makes the approved Wig Growth master template obey the
 * store's own three colour tokens.
 *
 * The problem it fixes
 * --------------------
 * The template ships one baked-in palette of its own decorative colours
 * (champagne gold, champagne-deep, espresso, espresso-soft, ivory, beige, rose,
 * the ink/line pair and the warm shadow) in public/wig-growth/assets/base.css.
 * Those custom properties are the template's, not a store's, so a store that
 * stored its own hex theme (ink / cream / accent) used to render its colours in
 * the places it set and the template's gold plus espresso everywhere else: a
 * "custom palette mix".
 *
 * What this module does
 * ---------------------
 * It derives the template's whole decorative palette from the store's three
 * tokens, and returns it as one small stylesheet served at
 * /tpl/<slug>/__layer/palette.css and linked AFTER the template's own three
 * sheets, so it wins on source order at equal specificity. The template files
 * themselves are never touched (byte-identical, see tests/wig-tree.test.ts).
 *
 * The mapping, in the brief's own words: accent for the gold/champagne roles,
 * ink for the dark roles, cream for the light roles, with the lightness
 * relationship of each role preserved. The relationship is not guessed: every
 * fraction below is measured off the template's own two anchors (espresso
 * #291c1b dark, ivory #faf6f0 light) at module load, so if the template's
 * palette ever changes the derivation follows it.
 *
 * Who gets the layer
 * ------------------
 * Only a store whose theme carries explicit hex tokens. A named design preset
 * already resolves to the palette it was designed with (src/lib/theme.ts
 * DESIGN_PRESETS) and renders correctly today, so it is left byte-for-byte
 * alone. See needsPaletteLayer().
 */

import { parsePalette, presetFor, isHex, isWigMaster, isWigStarter, mix, buildTheme } from '../lib/theme';

/**
 * The template's own decorative palette, copied here as constants so the
 * derivation can be measured against it. tests/wig-palette.test.ts reads
 * public/wig-growth/assets/base.css and fails if these ever drift from it.
 */
export const TEMPLATE_PALETTE = {
  espresso: '#291c1b',
  espressoSoft: '#3a2a28',
  ivory: '#faf6f0',
  champagne: '#c5a16b',
  champagneDeep: '#a8854f',
  rose: '#c99b9b',
  beige: '#e9dfd3',
  ink: '#282321',
  inkMuted: '#6b5f59',
  white: '#ffffff',
} as const;

/** The template's alphas for its line and shadow roles. */
const ALPHA = { line: 0.12, lineStrong: 0.24, lineInvert: 0.22, shadowSoft: 0.35, shadowCard: 0.45 };

/* ── colour maths (local, so this module has no other dependency) ───────── */

function rgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function rgba(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/**
 * Where `source` sits between the template's dark anchor and its light anchor.
 * 0 = the espresso end, 1 = the ivory end. Averaged over the three channels so
 * a warm or cool cast does not skew the position.
 */
function between(source: string, dark: string, light: string): number {
  const s = rgb(source);
  const d = rgb(dark);
  const l = rgb(light);
  const ts = [0, 1, 2].map((i) => (s[i]! - d[i]!) / (l[i]! - d[i]!));
  const t = ts.reduce((a, b) => a + b, 0) / 3;
  return Math.max(0, Math.min(1, t));
}

/** How far `source` sits from the accent end toward the dark end (0..1). */
function shadeOf(source: string, accent: string, dark: string): number {
  const s = rgb(source);
  const a = rgb(accent);
  const d = rgb(dark);
  const ts = [0, 1, 2].map((i) => (s[i]! - a[i]!) / (d[i]! - a[i]!));
  const t = ts.reduce((x, y) => x + y, 0) / 3;
  return Math.max(0, Math.min(1, t));
}

/* ── measured relationships (computed once, from the template itself) ──── */

const T = TEMPLATE_PALETTE;

/** espresso-soft sits this far above espresso toward ivory (0.07). */
const T_SOFT = between(T.espressoSoft, T.espresso, T.ivory);
/** the template's ink-muted sits this far along the ink→ivory ramp (0.31). */
const T_MUTED = between(T.inkMuted, T.ink, T.ivory);
/** beige sits this far along the same ramp (0.92). */
const T_BEIGE = between(T.beige, T.ink, T.ivory);
/** champagne-deep is champagne this far toward espresso (0.18). */
const T_DEEP = shadeOf(T.champagneDeep, T.champagne, T.espresso);
/**
 * rose is the template's soft blush: a light tint of the accent, not a hue of
 * its own. 0.55 is the tint that keeps it as far from ivory as the template's
 * rose is (it must stay visible as a --wash at 39%).
 */
const T_ROSE = 0.55;

export interface PaletteTokens {
  ink: string;
  cream: string;
  accent: string;
  accentDeep: string;
}

/**
 * The store's three tokens, whatever keys it stored them under, resolved the
 * same way the renderer resolves them (buildTheme), so the layer can never
 * disagree with the tokens the store's own CSS variables already carry.
 */
export function paletteTokens(themeRaw: unknown): PaletteTokens {
  const t = buildTheme(themeRaw);
  return { ink: t.ink, cream: t.bg, accent: t.accent, accentDeep: t.accentDeep };
}

/**
 * The template's decorative variables, derived from the store's tokens.
 * Every key here exists in the template's own :root; nothing new is invented.
 */
export function derivePalette(themeRaw: unknown): Record<string, string> {
  const { ink, cream, accent, accentDeep } = paletteTokens(themeRaw);
  const safe = (c: string, fallback: string) => (isHex(c) ? c : fallback);
  const I = safe(ink, '#000000');
  const C = safe(cream, '#ffffff');
  const A = safe(accent, I);
  const D = safe(accentDeep, mix(A, I, T_DEEP));

  return {
    /* dark roles → the store's ink, held off pure ink where the template
       holds its own soft dark off pure black */
    '--espresso': I,
    '--espresso-soft': mix(I, C, T_SOFT),
    '--ink': I,
    '--ink-muted': mix(I, C, T_MUTED),

    /* light roles → the store's cream; white stays the brightest surface */
    '--ivory': C,
    '--white': mix(C, '#ffffff', 0.72),
    '--beige': mix(I, C, T_BEIGE),

    /* gold / champagne / rose → the store's accent and its own deep + tint */
    '--champagne': A,
    '--champagne-deep': D,
    '--rose': mix(A, C, T_ROSE),

    /* hairlines and shadows keep the template's alphas, tinted with the tokens
       so no warm brown rule survives on a cool or plum store */
    '--line': rgba(I, ALPHA.line),
    '--line-strong': rgba(I, ALPHA.lineStrong),
    '--line-invert': rgba(C, ALPHA.lineInvert),
    '--shadow-soft': `0 18px 50px -24px ${rgba(I, ALPHA.shadowSoft)}`,
    '--shadow-card': `0 12px 34px -22px ${rgba(I, ALPHA.shadowCard)}`,
  };
}

/**
 * True for a wig-master store that has a palette worth remapping: either a
 * design preset (which resolves to real anchors through buildTheme) or explicit
 * hex tokens of its own.
 *
 * A preset store was previously excluded here on the assumption that it "already
 * renders the palette it was designed with". It does not: the template's own
 * stylesheets hold their champagne/espresso values and nothing re-declares them
 * per store, so a store on charcoal-gold painted the template's sand palette and
 * the design tool changed nothing at all. Presets now get the layer too, which is
 * what makes the preset choice visible on the page.
 */
export function needsPaletteLayer(themeRaw: unknown): boolean {
  /* Both wig families carry the same decorative palette (champagne / espresso /
     ivory), so both get the layer. This used to check isWigMaster only, which
     meant a wig-starter store on a preset resolved to no layer at all and kept
     painting the template's baked sand. The starter marker is disjoint from the
     master marks (theme.ts), so a skincare store still never reaches this. */
  if (!isWigMaster(themeRaw) && !isWigStarter(themeRaw)) return false;
  const palette = parsePalette(themeRaw);
  const preset = presetFor(palette);
  if (!preset) {
    const hasHex = ['ink', 'cream', 'ivory', 'bg', 'accent', 'champagne', 'amber', 'navy', 'forest'].some(
      (k) => isHex(palette[k])
    );
    if (!hasHex) return false;
  }
  /* A store already sitting on the template's own three anchors (a store whose
     colours ARE the template's palette, e.g. the sand-espresso row) has nothing
     to remap: deriving would move its rose and beige a shade and show up as a
     diff for no reason. Leave it untouched. */
  const { ink, cream, accent } = paletteTokens(themeRaw);
  return !(
    sameAnchor(ink, T.ink) &&
    sameAnchor(cream, T.ivory) &&
    sameAnchor(accent, T.champagne)
  );
}

/** True when a store token is the template's own anchor, within a jnd. */
function sameAnchor(a: string, b: string): boolean {
  if (!isHex(a)) return false;
  const x = rgb(a);
  const y = rgb(b);
  return Math.abs(x[0] - y[0]) <= 7 && Math.abs(x[1] - y[1]) <= 7 && Math.abs(x[2] - y[2]) <= 7;
}

/**
 * The stylesheet itself. One :root block remapping the template's decorative
 * variables, plus the one place the template hardcodes a gold (its field focus
 * glow) restated against the accent. Scoped to :root on purpose: the template
 * reads these properties from the root element, so nothing else needs scoping.
 */
export function paletteLayerCss(themeRaw: unknown): string | null {
  const paletteNeeded = needsPaletteLayer(themeRaw);
  let theme: Record<string, unknown> = {};
  if (themeRaw && typeof themeRaw === 'object') theme = themeRaw as Record<string, unknown>;
  else if (typeof themeRaw === 'string' && themeRaw.trim().startsWith('{')) {
    try { theme = JSON.parse(themeRaw) as Record<string, unknown>; } catch { theme = {}; }
  }
  const wordmarkUrl = typeof theme.wordmark_image_url === 'string' ? theme.wordmark_image_url.trim() : '';
  const wordmarkNeeded = /^https:\/\//i.test(wordmarkUrl) && wordmarkUrl.includes('wordmark-');
  const wordmarkCss = wordmarkNeeded ? [
    '/* Uploaded wordmark: image-only lockup with full opacity and legible sizing. */',
    '.site-header .wordmark:has(.wordmark__image) { display:inline-flex !important; flex:0 0 auto !important; flex-direction:row !important; align-items:center !important; justify-content:flex-start !important; justify-self:start !important; gap:0 !important; width:auto !important; height:auto !important; min-width:0 !important; min-height:0 !important; max-width:min(320px,32vw) !important; padding:0 !important; border:0 !important; border-radius:0 !important; background:transparent !important; box-shadow:none !important; aspect-ratio:auto !important; overflow:visible !important; }',
    '.site-header .wordmark:has(.wordmark__image)::before, .site-header .wordmark:has(.wordmark__image)::after, .site-header .wordmark:has(.wordmark__image) .wordmark__rule { content:none !important; display:none !important; }',
    '.site-header .wordmark .wordmark__image { display:block !important; width:auto !important; height:60px !important; min-width:0 !important; max-width:320px !important; max-height:60px !important; flex:0 0 auto !important; aspect-ratio:auto !important; object-fit:contain !important; object-position:left center !important; opacity:1 !important; filter:contrast(1.35) saturate(1.2) brightness(.9) drop-shadow(0 1px 1px rgba(41,28,27,.22)) !important; border-radius:0 !important; overflow:visible !important; }',
    '@media (min-width:900px) { .site-header__inner { min-height:88px !important; padding-inline:clamp(16px,2vw,24px) !important; } .site-header .wordmark { flex-shrink:0 !important; } .site-nav > ul { gap:clamp(1rem,1.45vw,1.5rem) !important; } .site-header__actions { gap:.5rem !important; margin-left:clamp(.65rem,1.2vw,1rem) !important; } }',
    '@media (max-width:899px) { .site-header__inner { position:relative !important; min-height:76px !important; padding-inline:12px !important; } .site-header .wordmark:has(.wordmark__image) { position:absolute !important; left:50% !important; top:50% !important; transform:translate(-50%,-50%) !important; max-width:min(220px,calc(100vw - 116px)) !important; z-index:2 !important; } .site-header .wordmark .wordmark__image { height:50px !important; max-height:50px !important; max-width:min(220px,calc(100vw - 116px)) !important; object-position:center !important; } .site-header__menu { margin-right:auto !important; z-index:3 !important; } .site-header__actions { margin-left:auto !important; gap:.25rem !important; z-index:3 !important; } }'
  ].join('\n') : '';
  const benefitVisibilityCss = [1, 2, 3, 4]
    .filter((index) => theme[`benefit${index}_enabled`] === false)
    .map((index) => `.marquee__track > ul > li:nth-child(${index}) { display:none !important; }`)
    .join('\n');
  const dynamicCss = [wordmarkCss, benefitVisibilityCss].filter(Boolean).join('\n');
  if (!paletteNeeded) return dynamicCss || null;
  const vars = derivePalette(themeRaw);
  const body = Object.entries(vars)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n');
  const accent = vars['--champagne'] as string;
  return `/*
 * ANAXX palette layer: the approved Wig Growth template's decorative palette,
 * derived from this store's own ink / cream / accent tokens.
 *
 * Served at /tpl/<slug>/__layer/palette.css and linked after the template's
 * three stylesheets, so these declarations win by source order. The template
 * files under public/wig-growth/ are untouched; removing this one <link> puts
 * the template's own champagne + espresso palette back.
 *
 * Roles: accent → champagne / champagne-deep / rose, ink → espresso / ink /
 * the dark half, cream → ivory / white / beige. Lightness relationships are the
 * template's own, measured from its two anchors.
 */

:root {
${body}
}

/* the template's one hardcoded gold: the field focus glow */
.field input:focus,
.field textarea:focus,
.field select:focus {
  box-shadow: 0 0 0 3px ${rgba(accent, 0.18)};
}
` + dynamicCss;
}
