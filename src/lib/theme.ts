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
  /** Display character. Read by --display-* in app.css; not a colour. */
  displayTracking: string;
  displayTransform: 'none' | 'uppercase';
  displayWeight: number;
  /** Derived, contrast-safe variants. Brand hue kept, lightness corrected. */
  accentText: string;
  /** Text that sits on top of --accent (badges, cart count). Contrast-safe. */
  accentInk: string;
  heroBtnBg: string;
  heroBtnFg: string;
  lineStrong: string;
  /**
   * True only when the store's own theme opts into the Wig Growth master
   * template (see isWigMaster). Everything it changes is inside the document
   * shell and the store's own tokens, so no other store is affected.
   */
  wigMaster: boolean;
}

const SERIF = "'Anaxx Serif', 'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const SANS = "'Anaxx Sans', 'DM Sans', system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

/**
 * Wig Growth master template. The typefaces and corner language are copied
 * from the approved ANAXX WIGS HAIR GROWTH master build, whose woff2 files are
 * vendored at public/fonts (SIL OFL, see public/fonts/FONTS.md) and whose
 * @font-face rules ship inline for opt-in stores only (public/assets/wig-fonts.css
 * -> WIG_FONTS_CSS). Scoped on purpose: a store opts in via its own theme JSON.
 */
export const WIG_DISPLAY_FONT =
  "'V-Cormorant', 'Cormorant Garamond', Georgia, 'Times New Roman', serif";
export const WIG_BODY_FONT =
  "'V-Dmsans', 'DM Sans', system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

/** Marks that opt a store into the master template. Never a client or brand name. */
const WIG_MARKS = new Set(['wig', 'wigs', 'wig-master', 'wigmaster']);

export function isWigMaster(themeRaw: unknown): boolean {
  const p = parsePalette(themeRaw);
  for (const key of ['template', 'vertical', 'preset', 'design', 'wig_master'] as const) {
    const v = (p[key] || '').trim().toLowerCase();
    if (WIG_MARKS.has(v) || v === 'true' && key === 'wig_master') return true;
  }
  return false;
}

/**
 * The starter hair template's own marker, and the only thing that opts a store
 * into it. Deliberately disjoint from WIG_MARKS: 'wig-starter' is not a master
 * mark, and no master mark is a starter mark, so the two templates can never
 * claim the same store. The marker alone is not enough either; the serve rule
 * also requires starter tier (see isWigStarterTenant in src/wig/starter.ts).
 */
const STARTER_MARKS = new Set(['wig-starter', 'wigstarter']);

export function isWigStarter(themeRaw: unknown): boolean {
  const p = parsePalette(themeRaw);
  for (const key of ['template', 'vertical', 'preset', 'design'] as const) {
    if (STARTER_MARKS.has((p[key] || '').trim().toLowerCase())) return true;
  }
  return false;
}

/**
 * The skincare growth template's own marker, and the only thing that opts a
 * store into it. Disjoint from the wig marks and from the starter mark, so no
 * two templates can claim the same store. The marker alone is not enough: the
 * serve rule also requires growth tier (isSkinGrowthTenant, src/wig/skin.ts).
 */
export function isSkinGrowth(themeRaw: unknown): boolean {
  const p = parsePalette(themeRaw);
  for (const key of ['template', 'vertical', 'design'] as const) {
    const v = (p[key] || '').trim().toLowerCase();
    if (v === 'skin-growth' || v === 'skingrowth') return true;
  }
  return false;
}

/**
 * The skincare STARTER template's own marker. Disjoint from every other mark,
 * so no two templates can claim one store. The marker alone is not enough: the
 * serve rule also requires starter tier (isSkinStarterTenant, skin-starter.ts).
 */
export function isSkinStarter(themeRaw: unknown): boolean {
  const p = parsePalette(themeRaw);
  for (const key of ['template', 'vertical', 'design'] as const) {
    const v = (p[key] || '').trim().toLowerCase();
    if (v === 'skin-starter' || v === 'skinstarter') return true;
  }
  return false;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export function isHex(v: unknown): v is string {
  return typeof v === 'string' && HEX.test(v.trim());
}

/** Accepts jsonb objects, JSON strings, a bare hex colour, or a preset name. */

/**
 * The admin's Storefront Design presets ("Plum + rose", "Charcoal + gold", ...)
 * save the chosen palette under brand_* keys:
 *
 *   brand_primary  the ink,   brand_secondary  the accent,
 *   brand_accent   the pale tint,   brand_bg  the page cream,
 *   brand_surface  the card surface
 *
 * Nothing in this runtime read those keys. parsePalette() returned them as
 * opaque extra strings, familyFor() found no token it understood, and the
 * storefront painted the template's own baked palette: a merchant could pick
 * plum, save it, see it saved, and still get a sand storefront. Aliasing them
 * onto the tokens the rest of the file understands is what makes a stored
 * design reach the served CSS at all.
 */
function aliasBrandTokens(palette: Record<string, string>): Record<string, string> {
  const out = { ...palette };
  const assign = (key: string, value: string | undefined) => {
    if (value && HEX.test(value) && !isHex(out[key])) out[key] = value;
  };
  assign('ink', out.brand_primary);
  assign('cream', out.brand_bg);
  assign('bg', out.brand_bg);
  assign('surface', out.brand_surface);
  assign('accent', out.brand_secondary);
  /* No sand token from the admin: tint the page cream toward the ink so cards
     read as their own surface instead of inheriting the template's warm beige. */
  if (isHex(out.brand_bg) && isHex(out.brand_primary) && !isHex(out.sand)) {
    out.sand = mix(out.brand_bg, out.brand_primary, 0.06);
  }
  return out;
}

export function parsePalette(theme: unknown): Record<string, string> {
  if (theme && typeof theme === 'object' && !Array.isArray(theme)) {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(theme as Record<string, unknown>)) {
      if (typeof v === 'string') out[k] = v.trim();
    }
    return aliasBrandTokens(out);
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

/* ── Design presets ─────────────────────────────────────────────────────
 * A preset is the single source of truth for a storefront's look: the colour
 * tokens the family renderer reads, the display face, the type character and
 * the corner radius. Admin lists exactly these, in this order, and stores one
 * id in stores.theme. Adding a preset here is the only change needed for it to
 * appear in both editors and render on the runtime.
 *
 * Coverage notes (checked against this file, which is what actually renders):
 *   velora family reads  ink, cream, accent, accentDeep, sand
 *   neria  family reads  forest, ivory, sage, champagne, white
 *   anaxx  family reads  navy, bg, amber, surface
 * Every preset below supplies the keys its own family reads, so no preset can
 * fall back to the neutral grey palette. Contrast is asserted in
 * tests/presets.test.ts (body 4.5:1, badge/large 3:1) and each preset must
 * differ from the others on bg, ink or accent.
 */
export interface DesignPreset {
  id: string;
  /** Descriptive, never a brand or client name. */
  label: string;
  /** One plain-words line for the admin picker. */
  note: string;
  family: ThemeFamily;
  tokens: Record<string, string>;
  displayFont: 'serif' | 'sans';
  radius: string;
  /** letter-spacing on display type */
  tracking: string;
  transform: 'none' | 'uppercase';
  weight: 400 | 500 | 600;
}

export const DESIGN_PRESETS: readonly DesignPreset[] = Object.freeze<DesignPreset[]>([
  {
    id: 'ivory-bronze',
    label: 'Ivory + bronze',
    note: 'Warm editorial cream, bronze accents, tight corners.',
    family: 'velora',
    tokens: {
      ink: '#2A211C',
      cream: '#FBF6EC',
      accent: '#A9753C',
      accentDeep: '#77481B',
      sand: '#EDE2D2',
    },
    displayFont: 'serif',
    radius: '3px',
    tracking: '0.004em',
    transform: 'none',
    weight: 400,
  },
  {
    id: 'navy-amber',
    label: 'Navy + amber',
    note: 'The house look: deep navy hero, amber cues, quiet serif.',
    family: 'anaxx',
    tokens: { navy: '#0E1B2B', bg: '#FFFFFF', amber: '#C0873C', surface: '#F6F4EF' },
    displayFont: 'serif',
    radius: '8px',
    tracking: '-0.02em',
    transform: 'none',
    weight: 400,
  },
  {
    id: 'forest-cream',
    label: 'Forest + cream',
    note: 'Bottle-green ink on ivory, centred heads, no rounding.',
    family: 'neria',
    tokens: {
      forest: '#1B3B2F',
      ivory: '#F7F4EB',
      sage: '#BFCDBC',
      champagne: '#A98B4F',
      white: '#FFFFFF',
    },
    displayFont: 'serif',
    radius: '2px',
    tracking: '0.01em',
    transform: 'none',
    weight: 400,
  },
  {
    id: 'plum-rose',
    label: 'Plum + rose',
    note: 'Soft plum ink, rose accents, generously rounded cards.',
    family: 'velora',
    tokens: {
      ink: '#3B1B33',
      cream: '#FCF4F8',
      accent: '#A04C79',
      accentDeep: '#76264F',
      sand: '#F2E2EA',
    },
    displayFont: 'serif',
    radius: '16px',
    tracking: '-0.015em',
    transform: 'none',
    weight: 400,
  },
  {
    id: 'charcoal-gold',
    label: 'Charcoal + gold',
    note: 'Monochrome fashion-house: near-black ink, gold cues, spaced caps.',
    family: 'anaxx',
    tokens: { navy: '#1D1D1B', bg: '#FBF9F4', amber: '#A87F33', surface: '#F2EFE7' },
    displayFont: 'sans',
    radius: '0',
    tracking: '0.16em',
    transform: 'uppercase',
    weight: 500,
  },
  {
    id: 'sand-espresso',
    label: 'Sand + espresso',
    note: 'Desert neutrals, espresso ink, spaced sans caps, square edges.',
    family: 'neria',
    tokens: {
      forest: '#3A2A1C',
      ivory: '#F2E8D6',
      sage: '#D9C4A2',
      champagne: '#86592C',
      white: '#FBF5EA',
    },
    displayFont: 'sans',
    radius: '0',
    tracking: '0.12em',
    transform: 'uppercase',
    weight: 500,
  },
  {
    id: 'slate-mist',
    label: 'Slate + mist',
    note: 'Cool blue-grey, light surfaces, medium sans display, soft corners.',
    family: 'velora',
    tokens: {
      ink: '#152B3A',
      cream: '#F2F7FA',
      accent: '#3F7186',
      accentDeep: '#265468',
      sand: '#E1EAF0',
    },
    displayFont: 'sans',
    radius: '12px',
    tracking: '-0.01em',
    transform: 'none',
    weight: 500,
  },
]);

const PRESET_BY_ID: ReadonlyMap<string, DesignPreset> = new Map(
  DESIGN_PRESETS.map((p) => [p.id, p])
);

/** Preset for a stored palette, when the palette names one we still ship. */
export function presetFor(palette: Record<string, string>): DesignPreset | undefined {
  const id = (palette.preset || palette.design || '').trim().toLowerCase();
  if (!id) return undefined;
  const direct = PRESET_BY_ID.get(id);
  if (direct) return direct;
  /* The admin's design ids are shorter than the preset ids they mean ("plum"
     for "plum-rose", "charcoal" for "charcoal-gold"), so a saved design used
     to resolve to nothing and the store kept the template palette. Accept the
     prefix form rather than storing a second lookup table. */
  return DESIGN_PRESETS.find((p) => p.id === id || p.id.startsWith(id + '-'));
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

type BaseTheme = Omit<
  StoreTheme,
  | 'accentText'
  | 'accentInk'
  | 'heroBtnBg'
  | 'heroBtnFg'
  | 'lineStrong'
  | 'displayTracking'
  | 'displayTransform'
  | 'displayWeight'
  | 'wigMaster'
>;

function familyBase(themeRaw: unknown): BaseTheme {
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
      line: get('line', mix(ink, cream, 0.85)),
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
      surface: get('surface', '#F6F4EF'),
      ink,
      inkSoft: mix(ink, bg, 0.38),
      line: get('line', mix(ink, bg, 0.86)),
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
 * Palette + preset → the base tokens. A named preset contributes its colour
 * tokens (so a store that only stored the id still gets real colours), then
 * its radius and display character. A stored custom palette keeps whatever it
 * set and only falls back to the family defaults.
 */
type Skin = {
  displayTracking: string;
  displayTransform: 'none' | 'uppercase';
  displayWeight: number;
};

function buildBase(themeRaw: unknown): BaseTheme & Skin {
  const stored = parsePalette(themeRaw);
  const preset = presetFor(stored);
  // Preset tokens first; anything the store itself stored still wins.
  const resolved = preset ? { ...preset.tokens, ...stored } : stored;
  const base = familyBase(preset ? resolved : themeRaw);

  return {
    ...base,
    radius: preset ? preset.radius : base.radius,
    displayFont: preset && preset.displayFont === 'sans' ? SANS : base.displayFont,
    displayTracking: preset ? preset.tracking : '-0.012em',
    displayTransform: preset ? preset.transform : 'none',
    displayWeight: preset ? preset.weight : 400,
  };
}

/**
 * Correct derived colours for WCAG AA *after* the palette is built, so every
 * family gets the same guarantee: secondary text, price/accent text, hero
 * button label and control borders are all readable on the surface they sit on.
 * The palette itself is never altered, only these derived tokens.
 */
function harden(base: BaseTheme & Skin): StoreTheme {
  const t: StoreTheme = {
    ...base,
    accentText: base.accentDeep,
    accentInk: base.ink,
    heroBtnBg: base.heroInk,
    heroBtnFg: base.ink,
    lineStrong: base.line,
    wigMaster: false,
  };
  const on: string[] = [t.bg, t.surface];
  t.heroInk = readable(t.heroInk, [t.heroBg], 4.6, contrast(t.heroBg, '#000000') > contrast(t.heroBg, '#ffffff') ? '#000000' : '#ffffff');
  t.inkSoft = readable(t.inkSoft, on, 4.6);
  t.accentText = readable(t.accentDeep, on, 4.6);
  t.heroBtnBg = t.heroInk;
  t.heroBtnFg = readable(pickOn(t.heroInk, [t.bg, t.heroBg, t.ink]), [t.heroInk], 4.6);
  // Badge and cart-count text sits on the accent, which can be pale (rose,
  // sand, mist). Pick whichever of ink / bg / black / white reads best there
  // and lift it to 4.5:1 so small uppercase caps stay legible.
  t.accentInk = readable(pickOn(t.accent, [t.ink, t.bg, '#111111', '#FFFFFF']), [t.accent], 4.5);
  t.lineStrong = readable(t.line, [t.bg, t.surface], 3.0);
  return t;
}

export function buildTheme(themeRaw: unknown): StoreTheme {
  const t = harden(buildBase(themeRaw));
  if (isWigMaster(themeRaw)) {
    // The master's own type and corners. Colours are untouched: they still come
    // from the store's palette, so a wig store keeps its own ink and accent.
    t.wigMaster = true;
    t.displayFont = WIG_DISPLAY_FONT;
    t.bodyFont = WIG_BODY_FONT;
    t.radius = '10px';
    t.displayTracking = '0.004em';
    t.displayTransform = 'none';
  }
  return t;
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
    '--accent-ink': t.accentInk,
    '--hero-btn-bg': t.heroBtnBg,
    '--hero-btn-fg': t.heroBtnFg,
    '--line-strong': t.lineStrong,
    '--radius': t.radius,
    '--font-display': t.displayFont,
    '--font-body': t.bodyFont,
    '--display-tracking': t.displayTracking,
    '--display-transform': t.displayTransform,
    '--display-weight': String(t.displayWeight),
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
    /* Starter is the compact single page: a peek at a product without leaving
       the collection is part of that, and the brief requires it. */
    quickView: true,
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
