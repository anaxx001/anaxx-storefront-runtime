import { describe, expect, it } from 'vitest';
import { buildTheme, isWigMaster, WIG_BODY_FONT, WIG_DISPLAY_FONT } from '../src/lib/theme';
import { documentShell } from '../src/render/document';
import { CRITICAL_CSS } from '../src/render/critical-css.generated';

const base = { ink: '#291c1b', cream: '#faf6f0', accent: '#c5a16b', accentDeep: '#a8854f', sand: '#e9dfd3' };

describe('the wig growth master template', () => {
  it('is opted into by the store own theme, never guessed', () => {
    expect(isWigMaster({ ...base })).toBe(false);
    expect(isWigMaster('navy-amber')).toBe(false);
    expect(isWigMaster({ ...base, template: 'wig' })).toBe(true);
    expect(isWigMaster(JSON.stringify({ ...base, vertical: 'wigs' }))).toBe(true);
    expect(isWigMaster({ ...base, preset: 'wig-master' })).toBe(true);
  });

  it('sets the master typefaces and corners, and leaves the palette alone', () => {
    const plain = buildTheme({ ...base });
    const wig = buildTheme({ ...base, template: 'wig' });
    expect(plain.wigMaster).toBe(false);
    expect(wig.wigMaster).toBe(true);
    expect(wig.displayFont).toBe(WIG_DISPLAY_FONT);
    expect(wig.bodyFont).toBe(WIG_BODY_FONT);
    expect(wig.radius).toBe('10px');
    expect(wig.bg).toBe(plain.bg);
    expect(wig.accent).toBe(plain.accent);
    expect(wig.accentText).toBe(plain.accentText);
  });

  it('hooks the document and inlines the master fonts only when opted in', () => {
    const opts = {
      seo: {
        title: 'Store · Anaxx',
        description: 'x',
        canonical: 'https://anaxx-storefront-preview.pages.dev/s/x',
        image: null,
        robots: 'index',
      },
      body: '<main id="main"></main>',
      preview: false,
      status: 'ok' as const,
    };
    const plain = documentShell({ ...opts, theme: buildTheme({ ...base }) });
    expect(/<html[^>]*data-wig="master"/.test(plain)).toBe(false);
    expect(plain).not.toContain('V-Cormorant');

    const wig = documentShell({ ...opts, tier: 'growth' as const, theme: buildTheme({ ...base, template: 'wig' }) });
    expect(/<html[^>]*data-wig="master"/.test(wig)).toBe(true);
    expect(wig).toContain("data-tier='growth'".replace(/'/g, '"'));
    expect(wig).toContain('@font-face');
    expect(wig).toContain('V-Cormorant');
    expect(wig).toContain('V-Dmsans');
    expect(wig).toContain('/assets/fonts/cormorant-400-normal.woff2');
    expect(wig).toContain('/assets/wig-master.css');
    expect(wig).toContain('data-wig-theme');
  });

  it('scopes the token layer to a growth wig document, so starter never sees it', () => {
    expect(CRITICAL_CSS).toContain("[data-tier='growth'][data-wig='master']");
    const all = CRITICAL_CSS.split('}');
    for (const rule of all) {
      if (!rule.includes("data-wig='master'")) continue;
      const selector = rule.split('{')[0].trim();
      if (!selector || selector.startsWith('@')) continue;
      expect(selector).toContain("[data-tier='growth']");
    }
  });
});
