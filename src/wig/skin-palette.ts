/**
 * Palette resolution for the SKINCARE GROWTH master template.
 *
 * The approved template ships one baked-in palette of seventeen colour tokens
 * (cocoa / ivory / champagne) inside its own `storeConfig.palette` object, which
 * is compiled into its JS bundle. Without this layer a store that stored its own
 * colours in `stores.theme` would render its own tokens where the template reads
 * one and the sample cocoa everywhere else: the palette mix the wig master had
 * before src/wig/palette.ts.
 *
 * What this module does, in the same shape as the wig layer:
 *   - reads the store's own theme (hex tokens, or a design preset name),
 *   - takes the three anchors a skincare palette actually has
 *     (forest = deepest ink, ivory = page surface, champagne = accent),
 *   - derives the full seventeen-token object from those three anchors, using the
 *     SAME key names the template's applyPalette() writes onto :root, so the
 *     bundle substitution in src/wig/skin.ts is a straight key-for-key swap.
 *
 * Any key the store supplied itself wins verbatim; nothing is moved on top of an
 * explicit value. The fractions below are measured off the template's own
 * palette (its cocoa anchors and its champagne), not invented: an ivory-warm
 * surface sits 4% toward the dark anchor, beige 9%, the warm taupe about 43%
 * from accent toward ink, and so on.
 *
 * The template files under public/skin-growth/ are never touched.
 */

import { buildTheme, isHex, mix, parsePalette } from '../lib/theme';

/** The template's own palette, copied as constants so the derivation can be
 *  measured against it. tests/skin-palette.test.ts reads
 *  public/skin-growth/assets/index-*.js and fails if these drift. */
export const TEMPLATE_PALETTE = {
  forest: '#3A241B',
  forestDeep: '#271710',
  forestSoft: '#6B4A3A',
  ivory: '#FBF6EF',
  ivoryWarm: '#F4EADF',
  beige: '#ECE0D1',
  sage: '#B59A85',
  sageLight: '#D8C7B6',
  charcoal: '#2A201B',
  charcoalSoft: '#6E6157',
  champagne: '#C49A6C',
  champagneMuted: '#D8C2A2',
  accent: '#C98A6B',
  accentSoft: '#EBD2C1',
  white: '#FFFFFF',
  line: '#E6DACB',
  lineLight: '#F1E8DB',
} as const;

export const SKIN_PALETTE_KEYS = Object.keys(TEMPLATE_PALETTE) as Array<
  keyof typeof TEMPLATE_PALETTE
>;

export type SkinPalette = Record<keyof typeof TEMPLATE_PALETTE, string>;

export interface SkinAnchors {
  /** deepest brand ink */
  forest: string;
  /** page surface */
  ivory: string;
  /** primary accent */
  champagne: string;
}

/**
 * The store's three anchors, whatever shape its theme is in.
 *
 * Skincare stores store the template's own key names (forest / ivory /
 * champagne, as neria-skin does). A store that stored the generic runtime tokens
 * (ink / cream / accent) or a design preset name resolves through the runtime's
 * own buildTheme, so this layer can never disagree with the rest of the store.
 */
export function skinAnchors(themeRaw: unknown): SkinAnchors {
  const p = parsePalette(themeRaw);
  let built: { ink: string; bg: string; accent: string } | null = null;
  try {
    built = buildTheme(themeRaw);
  } catch {
    built = null;
  }
  const pick = (own: string | undefined, fallback: string | undefined, last: string) => {
    if (isHex(own)) return own.trim().toUpperCase();
    if (isHex(fallback)) return fallback.trim().toUpperCase();
    return last;
  };
  return {
    forest: pick(p.forest, built && built.ink, TEMPLATE_PALETTE.forest),
    ivory: pick(p.ivory || p.cream, built && built.bg, TEMPLATE_PALETTE.ivory),
    champagne: pick(p.champagne, built && built.accent, TEMPLATE_PALETTE.champagne),
  };
}

/* Fractions measured off the template's own palette, once, at module load.
 * A palette is a gradient between three anchors; measuring the template's own
 * tokens on that gradient is what keeps a vendor palette in the same key. */
function toward(source: string, a: string, b: string): number {
  const parse = (hex: string): [number, number, number] => {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  const s = parse(source);
  const x = parse(a);
  const y = parse(b);
  const ts = [0, 1, 2].map((i) => {
    const span = y[i]! - x[i]!;
    return span === 0 ? 0 : (s[i]! - x[i]!) / span;
  });
  return Math.max(0, Math.min(1, ts.reduce((p, q) => p + q, 0) / 3));
}

const D = TEMPLATE_PALETTE.forest;
const L = TEMPLATE_PALETTE.ivory;
const A = TEMPLATE_PALETTE.champagne;

const R = {
  forestSoft: toward(TEMPLATE_PALETTE.forestSoft, D, L),
  ivoryWarm: toward(TEMPLATE_PALETTE.ivoryWarm, L, D),
  beige: toward(TEMPLATE_PALETTE.beige, L, D),
  sage: toward(TEMPLATE_PALETTE.sage, A, D),
  sageLight: toward(TEMPLATE_PALETTE.sageLight, A, L),
  charcoal: toward(TEMPLATE_PALETTE.charcoal, D, L),
  charcoalSoft: toward(TEMPLATE_PALETTE.charcoalSoft, D, L),
  champagneMuted: toward(TEMPLATE_PALETTE.champagneMuted, A, L),
  accent: toward(TEMPLATE_PALETTE.accent, A, L),
  accentSoft: toward(TEMPLATE_PALETTE.accentSoft, A, L),
  line: toward(TEMPLATE_PALETTE.line, L, D),
  lineLight: toward(TEMPLATE_PALETTE.lineLight, L, D),
};

/** camelCase palette key → the CSS custom property the template reads.
 *  forestDeep → --forest-deep, ivoryWarm → --ivory-warm, lineLight → --line-light. */
export function skinCssVar(key: string): string {
  return `--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
}

/**
 * The palette as a stylesheet.
 *
 * The templates' own stylesheets (and, for skin growth, the token layer
 * restored in src/wig/skin.ts) declare these seventeen properties at :root with
 * the approved sample's cocoa values baked in. The templates read them from the
 * root element and nothing re-declares them per store, so a store on a design
 * preset painted the sample palette no matter what its theme said. Appending
 * this block after the template's own declarations wins by source order at the
 * same :root specificity, which is the only place these properties are set.
 */
export function skinPaletteCss(themeRaw: unknown): string {
  const palette = skinPalette(themeRaw);
  const body = SKIN_PALETTE_KEYS.map((k) => `  ${skinCssVar(k)}: ${palette[k]};`).join('\n');
  return `\n/* ANAXX skin palette layer: this store's own anchors, last so they win by source order. */\n:root {\n${body}\n}\n`;
}

/** The full seventeen tokens, the store's own values winning where supplied. */
export function skinPalette(themeRaw: unknown): SkinPalette {
  const p = parsePalette(themeRaw);
  const { forest, ivory, champagne } = skinAnchors(themeRaw);

  const derived: Record<string, string> = {
    forest,
    forestDeep: mix(forest, '#000000', 0.2),
    forestSoft: mix(forest, ivory, R.forestSoft),
    ivory,
    ivoryWarm: mix(ivory, forest, R.ivoryWarm),
    beige: mix(ivory, forest, R.beige),
    sage: mix(champagne, forest, R.sage),
    sageLight: mix(champagne, ivory, R.sageLight),
    charcoal: mix(forest, ivory, R.charcoal),
    charcoalSoft: mix(forest, ivory, R.charcoalSoft),
    champagne,
    champagneMuted: mix(champagne, ivory, R.champagneMuted),
    accent: mix(champagne, ivory, R.accent),
    accentSoft: mix(champagne, ivory, R.accentSoft),
    white: TEMPLATE_PALETTE.white,
    line: mix(ivory, forest, R.line),
    lineLight: mix(ivory, forest, R.lineLight),
  };

  // Explicit store values are never moved on top of.
  for (const key of SKIN_PALETTE_KEYS) {
    const own = p[key];
    if (isHex(own)) derived[key] = own.trim().toUpperCase();
  }
  return derived as unknown as SkinPalette;
}
