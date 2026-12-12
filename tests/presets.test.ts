/**
 * Design presets.
 *
 * Three things are asserted here, because all three have broken before:
 *   1. every preset renders as its own family, never the neutral grey palette
 *   2. every preset is legible: body text 4.5:1, badges/large 3:1
 *   3. no two presets are the same design (bg + ink + accent differ)
 *
 * It reads the real buildTheme(), so it fails if a token the family renderer
 * wants is missing or a colour drifts below the ratios.
 */

import { describe, expect, it } from 'vitest';
import {
  DESIGN_PRESETS,
  buildTheme,
  contrast,
  presetFor,
  themeVars,
  themeStyleAttr,
} from '../src/lib/theme';

describe('design presets', () => {
  it('ships at least four genuinely distinct designs', () => {
    expect(DESIGN_PRESETS.length).toBeGreaterThanOrEqual(4);
    expect(DESIGN_PRESETS.length).toBeLessThanOrEqual(7);
    const ids = new Set(DESIGN_PRESETS.map((p) => p.id));
    expect(ids.size).toBe(DESIGN_PRESETS.length);
    const combos = new Set(
      DESIGN_PRESETS.map((p) => {
        const t = buildTheme(p.id);
        return `${t.bg}|${t.ink}|${t.accent}`;
      })
    );
    expect(combos.size).toBe(DESIGN_PRESETS.length);
  });

  for (const preset of DESIGN_PRESETS) {
    describe(preset.id, () => {
      const t = buildTheme(preset.id);

      it('renders as its own family, not neutral', () => {
        expect(t.family).toBe(preset.family);
        expect(t.family).not.toBe('neutral');
        expect(presetFor({ preset: preset.id })).toBe(preset);
      });

      it('keeps body text legible on both surfaces', () => {
        expect(contrast(t.ink, t.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.ink, t.surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.inkSoft, t.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.accentText, t.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.accentText, t.surface)).toBeGreaterThanOrEqual(4.5);
      });

      it('keeps badges, buttons and hero type readable', () => {
        // Badge / cart-count text on the accent is --accent-ink, not ink.
        expect(contrast(t.accentInk, t.accent)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.heroInk, t.heroBg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.heroBtnFg, t.heroBtnBg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.lineStrong, t.bg)).toBeGreaterThanOrEqual(3);
      });

      it('carries its own display character into the css vars', () => {
        const vars = themeVars(t);
        expect(vars['--display-tracking']).toBe(preset.tracking);
        expect(vars['--display-transform']).toBe(preset.transform);
        expect(vars['--display-weight']).toBe(String(preset.weight));
        expect(vars['--radius']).toBe(preset.radius);
        expect(vars['--font-display']).toBe(t.displayFont);
        // The full attribute is what document.ts interpolates.
        const attr = themeStyleAttr(t);
        expect(attr.startsWith(' style="')).toBe(true);
        expect(attr).toContain('--display-tracking');
        expect(attr).not.toContain('undefined');
      });
    });
  }

  it('keeps a stored custom palette working unchanged', () => {
    const t = buildTheme({ ink: '#222222', cream: '#FFFFFF', accent: '#B85C38' });
    expect(t.family).toBe('velora');
    expect(t.displayTransform).toBe('none');
    expect(contrast(t.ink, t.bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('treats an unknown preset name as the neutral fallback, not a crash', () => {
    const t = buildTheme('some-removed-preset');
    expect(t.family).toBe('neutral');
    expect(contrast(t.ink, t.bg)).toBeGreaterThanOrEqual(4.5);
  });
});
