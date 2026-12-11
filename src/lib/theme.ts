import { DEFAULT_TIER, TIER_MAP } from '../config/tier-map';
import type { Tier } from './resolve';

export type LayoutVariant = 'fullbleed' | 'split' | 'plain';
export type ThemeFamily = 'velora' | 'neria' | 'anaxx' | 'neutral';

export interface StoreTheme {
  family: ThemeFamily;
  layout: LayoutVariant;
  palette: Record<string, string>;
  bg: string;
  surface: string;
  ink: string;
  inkSoft: string;
  line: string;
  accent: string;
  accentDeep: string;
  heroBg: string;
  heroInk: string;
  radius: string;
  displayFont: string;
  bodyFont: string;
  /** Derived, contrast-safe variants. Brand hue kept, lightness corrected. */
  accentText: string;
  heroBtnBg: string;
  heroBtnFg: string;
  lineStrong: string;
}

const SERIF = "'Anaxx Serif', 'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const SANS = "'Anaxx Sans', 'DM Sans', system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export function isHex(v: unknown): v is string {
  return typeof v === 'string' && HEX.test(v.trim());
}

/** Accepts jsonb objects, JSON strings, a bare hex colour, or a preset name. */
export function parsePalette(theme: unknown): Record<string, string> {
  if (theme && typeof theme === 'object' && !Array.isArray(theme)) {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(theme as Record<string, unknown>)) {
      if (typeof v === 'string') out[k] = v.trim();
    }
    return out;
  }
  if (typeof theme !== 'string') return {};
  const raw = theme.trim();
  if (!raw) return {};
  if (raw.startsWith('{') || raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      return parsePalette(parsed);
    } catch {
      return {};
    }
  }
  if (HEX.test(raw)) return { base: raw };
  // Preset names such as "navy-amber".
  return { preset: raw.toLowerCase() };
}

function hexToRgb(hex: string): [number, number, number] | null {
  if (!HEX.test(hex)) return null;
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length === 8) h = h.slice(0, 6);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('');
}

/** Mix `b` into `a` by amount (0..1). Used to tint hero panels from tokens. */
export function mix(a: string, b: string, amount: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  if (!ca || !cb) return a;
  const t = Math.max(0, Math.min(1, amount));
  return rgbToHex([ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t]);
}

/** WCAG relative luminance / contrast — used by the accessibility tests. */
export function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Palette shape → brand family. The existing stores store different key sets:
 *   velora  { ink, cream, accent, accentDeep, blush, sand }
 *   neria   { forest, forestDeep, ivory, beige, sage, champagne, … }
 *   glow    "navy-amber"
 * Family decides layout variant + typographic treatment, never the colours:
 * every colour used comes from the store's own tokens.
 */
/**
 * Darken (or lighten) `fg` toward `toward` until it clears `min` against every
 * background it can sit on. Used to derive text-safe variants of brand colours
 * without throwing the palette away: the hue survives, only the lightness moves.
 */
export function readable(fg: string, against: string[], min = 4.5, toward = '#000000'): string {
  const start = contrast(fg, against[0]);
  if (against.every((b) => contrast(fg, b) >= min)) return fg;
  let best = fg;
  for (let t = 0.02; t <= 1.0001; t += 0.02) {
    const cand = mix(fg, toward, t);
    if (against.every((b) => contrast(cand, b) >= min)) return cand;
    best = cand;
  }
  return best;
}

/** Whichever of the candidates reads best on `bg`. */
export function pickOn(bg: string, candidates: string[]): string {
  return candidates.reduce((a, b) => (contrast(b, bg) > contrast(a, bg) ? b : a));
}

export function familyFor(palette: Record<string, string>): ThemeFamily {
  if (palette.preset === 'navy-amber' || 'navy' in palette) return 'anaxx';
  if ('forest' in palette) return 'neria';
  if ('ink' in palette || 'cream' in palette || 'espresso' in palette) return 'velora';
  if ('base' in palette) return 'neutral';
  return 'neutral';
}

type BaseTheme = Omit<StoreTheme, 'accentText' | 'heroBtnBg' | 'heroBtnFg' | 'lineStrong'>;

function buildBase(themeRaw: unknown): BaseTheme {
  const palette = parsePalette(themeRaw);
  const family = familyFor(palette);
  const get = (k: string, fallback: string) => (isHex(palette[k]) ? palette[k] : fallback);

  if (family === 'velora') {
    const ink = get('ink', '#291c1b');
    const cream = get('cream', '#faf6f0');
    const accent = get('accent', '#c5a16b');
    return {
      family,
      layout: 'fullbleed',
      palette,
      bg: cream,
      surface: get('sand', '#e9dfd3'),
      ink,
      inkSoft: mix(ink, cream, 0.32),
      line: mix(ink, cream, 0.85),
      accent,
      accentDeep: get('accentDeep', mix(accent, ink, 0.25)),
      heroBg: ink,
      heroInk: cream,
      radius: '10px',
      displayFont: SERIF,
      bodyFont: SANS,
    };
  }

  if (family === 'neria') {
    const forest = get('forest', '#193D32');
    const ivory = get('ivory', '#F8F6F0');
    const sage = get('sage', '#B8C4B1');
    const accent = get('champagne', '#C5AD7A');
    return {
      family,
      layout: 'split',
      palette,
      bg: ivory,
      surface: get('white', '#FFFFFF'),
      ink: forest,
      inkSoft: mix(forest, ivory, 0.62),
      line: get('line', mix(forest, ivory, 0.85)),
      accent,
      accentDeep: mix(accent, forest, 0.2),
      heroBg: mix(ivory, sage, 0.42),
      heroInk: forest,
      radius: '2px',
      displayFont: SERIF,
      bodyFont: SANS,
    };
  }

  if (family === 'anaxx') {
    const ink = get('navy', '#0E1B2B');
    const bg = get('bg', '#FFFFFF');
    const accent = get('amber', '#C0873C');
    return {
      family,
      layout: 'fullbleed',
      palette,
      bg,
      surface: '#F6F4EF',
      ink,
      inkSoft: mix(ink, bg, 0.38),
      line: mix(ink, bg, 0.86),
      accent,
      accentDeep: mix(accent, ink, 0.22),
      heroBg: ink,
      heroInk: '#F7F5F0',
      radius: '8px',
      displayFont: SERIF,
      bodyFont: SANS,
    };
  }

  const base = get('base', '#222222');
  return {
    family: 'neutral',
    layout: 'plain',
    palette,
    bg: '#FFFFFF',
    surface: mix(base, '#FFFFFF', 0.9),
    ink: base,
    inkSoft: mix(base, '#FFFFFF', 0.4),
    line: mix(base, '#FFFFFF', 0.85),
    accent: base,
    accentDeep: base,
    heroBg: mix(base, '#FFFFFF', 0.9),
    heroInk: base,
    radius: '4px',
    displayFont: SERIF,
    bodyFont: SANS,
  };
}

/**
 * Correct derived colours for WCAG AA *after* the palette is built, so every
 * family gets the same guarantee: secondary text, price/accent text, hero
 * button label and control borders are all readable on the surface they sit on.
 * The palette itself is never altered, only these derived tokens.
 */
function harden(base: BaseTheme): StoreTheme {
  const t: StoreTheme = { ...base, accentText: base.accentDeep, heroBtnBg: base.heroInk, heroBtnFg: base.ink, lineStrong: base.line };
  const on: string[] = [t.bg, t.surface];
  t.heroInk = readable(t.heroInk, [t.heroBg], 4.6, contrast(t.heroBg, '#000000') > contrast(t.heroBg, '#ffffff') ? '#000000' : '#ffffff');
  t.inkSoft = readable(t.inkSoft, on, 4.6);
  t.accentText = readable(t.accentDeep, on, 4.6);
  t.heroBtnBg = t.heroInk;
  t.heroBtnFg = readable(pickOn(t.heroInk, [t.bg, t.heroBg, t.ink]), [t.heroInk], 4.6);
  t.lineStrong = readable(t.line, [t.bg, t.surface], 3.0);
  return t;
}

export function buildTheme(themeRaw: unknown): StoreTheme {
  return harden(buildBase(themeRaw));
}

/** CSS custom properties for the <html> element (server-rendered, no FOUC). */
export function themeVars(t: StoreTheme): Record<string, string> {
  return {
    '--bg': t.bg,
    '--surface': t.surface,
    '--ink': t.ink,
    '--ink-soft': t.inkSoft,
    '--line': t.line,
    '--accent': t.accent,
    '--accent-deep': t.accentDeep,
    '--hero-bg': t.heroBg,
    '--hero-ink': t.heroInk,
    '--accent-text': t.accentText,
    '--hero-btn-bg': t.heroBtnBg,
    '--hero-btn-fg': t.heroBtnFg,
    '--line-strong': t.lineStrong,
    '--radius': t.radius,
    '--font-display': t.displayFont,
    '--font-body': t.bodyFont,
  };
}

/**
 * The full `style="…"` attribute for <html>, not just its declarations.
 * document.ts interpolates the return value straight after `<html lang="en"`,
 * so the wrapper is part of the contract: without it the browser sees
 * `<html lang="en"--bg:…>` and drops every token (no palette, no fonts).
 * Values are theme-generated (hex colours, numeric radii, quoted family
 * names), never user HTML, so only the attribute quotes need care.
 */
export function themeStyleAttr(t: StoreTheme): string {
  const decls = Object.entries(themeVars(t))
    .map(([k, v]) => `${k}:${v.replace(/"/g, "'")}`)
    .join(';');
  return ` style="${decls}"`;
}

/* ── Tier / feature gating ─────────────────────────────────────────────── */

export interface Features {
  filters: boolean;
  sort: boolean;
  quickView: boolean;
  related: boolean;
  /** Search box over name + category. Growth only. */
  search: boolean;
  /** Cart shell, add-to-cart buttons and the WhatsApp cart checkout. */
  cart: boolean;
  /** /s/<slug>/p/<id> product pages. */
  productPage: boolean;
}

export const FEATURE_MAP: Readonly<Record<Tier, Features>> = Object.freeze({
  starter: Object.freeze({
    filters: false,
    sort: false,
    quickView: false,
    related: false,
    search: false,
    cart: true,
    productPage: true,
  }),
  growth: Object.freeze({
    filters: true,
    sort: true,
    quickView: true,
    related: true,
    search: true,
    cart: true,
    productPage: true,
  }),
});

export function featuresForTier(tier: Tier): Features {
  return FEATURE_MAP[tier] ?? FEATURE_MAP.starter;
}

/** Slug-keyed public fallback used only because anon cannot read stores.tier. */
export function tierFromMap(slug: string): Tier {
  return TIER_MAP[slug] ?? DEFAULT_TIER;
}

/**
 * Tier precedence:
 *   1. ?tier= override — preview mode only (demos and tests)
 *   2. stores.tier from the database — used whenever the column is readable
 *   3. public slug → tier map (src/config/tier-map.ts)
 *   4. 'starter' — the safer feature set
 */
export function resolveTier(opts: {
  slug: string;
  dbTier?: string | null;
  override?: Tier | null;
}): { tier: Tier; source: 'override' | 'database' | 'map' | 'default' } {
  if (opts.override === 'growth' || opts.override === 'starter') {
    return { tier: opts.override, source: 'override' };
  }
  const db = (opts.dbTier || '').toLowerCase();
  if (db === 'growth' || db === 'starter') return { tier: db, source: 'database' };
  if (TIER_MAP[opts.slug]) return { tier: TIER_MAP[opts.slug], source: 'map' };
  return { tier: DEFAULT_TIER, source: 'default' };
}
