/**
 * WCAG AA contrast audit for the two Phase 1 palettes.
 *
 * Every row is a foreground/background pair the stylesheet really renders
 * (src/styles/app.css), using the same CSS custom properties the server emits:
 *   colour  = var(--token)
 *   muted   = color-mix(in srgb, var(--ink) N%, transparent)  → ink at N% alpha
 *   opacity = an element-level `opacity:` over its own background
 * so alpha is composited here exactly as the browser composites it, and a pass
 * means the rendered pixel pair passes, not a synthetic swatch.
 *
 * Needs: 4.5 for normal text, 3.0 for large text and non-text UI (WCAG AA).
 */
import { buildTheme, contrast, mix, type StoreTheme } from '../src/lib/theme';

const THEMES: Record<string, unknown> = {
  'velora-hair': '{"ink": "#291c1b", "cream": "#faf6f0", "accent": "#c5a16b", "accentDeep": "#a8854f", "blush": "#c99b9b", "sand": "#e9dfd3"}',
  'neria-skin': '{"forest":"#193D32","forestDeep":"#102B23","ivory":"#F8F6F0","beige":"#EAE5D9","sage":"#B8C4B1","champagne":"#C5AD7A"}',
};

interface Pair {
  label: string;
  fg: string;
  bg: string;
  alpha?: number;
  need: number;
  note?: string;
}

function pairs(t: StoreTheme): Pair[] {
  const rows: Pair[] = [
    { label: 'body text (ink) on page bg', fg: t.ink, bg: t.bg, need: 4.5 },
    { label: 'body text (ink) on card surface', fg: t.ink, bg: t.surface, need: 4.5 },
    { label: 'secondary text (--ink-soft) on bg', fg: t.inkSoft, bg: t.bg, need: 4.5 },
    { label: 'secondary text (--ink-soft) on surface', fg: t.inkSoft, bg: t.surface, need: 4.5 },
    { label: 'price (--accent-text) on surface', fg: t.accentText, bg: t.surface, need: 4.5, note: 'card price / qv price' },
    { label: 'price (--accent-text) on bg', fg: t.accentText, bg: t.bg, need: 4.5, note: 'link + hover text' },
    { label: 'nav / brand text (ink @ .82) on bg', fg: t.ink, bg: t.bg, alpha: 0.82, need: 4.5 },
    { label: 'sale badge (ink) on accent', fg: t.ink, bg: t.accent, need: 4.5 },
    { label: 'primary button label (bg) on ink', fg: t.bg, bg: t.ink, need: 4.5 },
    { label: 'chip / control border (--line-strong) on bg', fg: t.lineStrong, bg: t.bg, need: 3, note: 'non-text' },
    { label: 'footer link (ink @ .78) on bg', fg: t.ink, bg: t.bg, alpha: 0.78, need: 4.5 },
    { label: 'footer meta (--accent-text) on bg', fg: t.accentText, bg: t.bg, need: 4.5 },
  ];

  if (t.family === 'neria') {
    rows.push(
      { label: 'hero eyebrow (--accent-text) on hero bg', fg: t.accentText, bg: t.heroBg, need: 4.5 },
      { label: 'hero title (ink) on hero bg', fg: t.ink, bg: t.heroBg, need: 4.5 },
      { label: 'hero title accent line (ink @ .82) on hero bg', fg: t.ink, bg: t.heroBg, alpha: 0.82, need: 4.5 },
      { label: 'hero lede (ink @ .74) on hero bg', fg: t.ink, bg: t.heroBg, alpha: 0.74, need: 4.5 },
      { label: 'hero stat label (--accent-text) on hero bg', fg: t.accentText, bg: t.heroBg, need: 4.5 },
      { label: 'growth chip (bg) on ink', fg: t.bg, bg: t.ink, need: 4.5 },
    );
  } else {
    rows.push(
      { label: 'hero eyebrow (hero-ink @ .78) on hero bg', fg: t.heroInk, bg: t.heroBg, alpha: 0.78, need: 4.5, note: 'under a photo + scrim' },
      { label: 'hero title (hero-ink) on hero bg', fg: t.heroInk, bg: t.heroBg, need: 4.5 },
      { label: 'hero lede (hero-ink @ .8) on hero bg', fg: t.heroInk, bg: t.heroBg, alpha: 0.8, need: 4.5 },
      { label: 'hero solid button (ink) on hero-ink', fg: t.ink, bg: t.heroInk, need: 4.5 },
    );
  }

  rows.push(
    { label: 'contact band text (bg) on ink', fg: t.bg, bg: t.ink, need: 4.5 },
    { label: 'contact band eyebrow (bg @ .66) on ink', fg: t.bg, bg: t.ink, alpha: 0.66, need: 4.5 },
    { label: 'contact band lede (bg @ .78) on ink', fg: t.bg, bg: t.ink, alpha: 0.78, need: 4.5 },
  );

  return rows;
}

/** Composite `fg` at `alpha` over `bg`, exactly like opacity / color-mix do. */
function over(fg: string, bg: string, alpha: number): string {
  return mix(bg, fg, alpha);
}

const out: Record<string, unknown> = {};
let totalFailures = 0;

for (const [slug, raw] of Object.entries(THEMES)) {
  const t = buildTheme(raw);
  const rows = pairs(t).map((p) => {
    const fg = p.alpha == null ? p.fg : over(p.fg, p.bg, p.alpha);
    const ratio = contrast(fg, p.bg);
    return { ...p, effectiveFg: fg, ratio: Number(ratio.toFixed(2)), pass: ratio >= p.need };
  });
  totalFailures += rows.filter((r) => !r.pass).length;
  out[slug] = {
    family: t.family,
    tokens: {
      bg: t.bg, surface: t.surface, ink: t.ink, inkSoft: t.inkSoft, line: t.line,
      accent: t.accent, accentDeep: t.accentDeep, accentText: t.accentText,
      heroBg: t.heroBg, heroInk: t.heroInk, lineStrong: t.lineStrong,
    },
    rows,
    failures: rows.filter((r) => !r.pass).length,
  };

  console.log(`\n${slug} (${t.family})  bg ${t.bg}  surface ${t.surface}  ink ${t.ink}`);
  for (const r of rows) {
    console.log(
      `${r.pass ? 'PASS' : 'FAIL'}  ${String(r.ratio).padStart(6)}:1  need ${r.need}  ${r.label}${r.note ? `  [${r.note}]` : ''}`,
    );
  }
  console.log(
    `\nhardened --accent-text ${t.accentText} would give ` +
      `${contrast(t.accentText, t.surface).toFixed(2)}:1 on surface, ` +
      `${contrast(t.accentText, t.bg).toFixed(2)}:1 on bg`,
  );
}

console.log(`\ntotal failing pairs: ${totalFailures}`);

const { writeFileSync } = await import('node:fs');
writeFileSync(process.env.CONTRAST_OUT || '/tmp/contrast.json', JSON.stringify(out, null, 2));
