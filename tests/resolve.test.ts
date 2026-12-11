
import { describe, expect, it } from 'vitest';
import { resolveTenant, normaliseHostname, SLUG_RE } from '../src/lib/resolve';

const BASE = 'anaxx-storefront-preview.pages.dev';

const r = (host: string, path = '/', search = '') =>
  resolveTenant({ hostname: host, pathname: path, search });

describe('hostname / subdomain resolution', () => {
  it('takes the first label of a subdomain as the slug', () => {
    const x = r('velora-hair.anaxx-storefront-preview.pages.dev');
    expect(x.slug).toBe('velora-hair');
    expect(x.source).toBe('subdomain');
    expect(x.reason).toBeNull();
  });

  it('ignores the base domain itself (no tenant)', () => {
    const x = r(BASE);
    expect(x.slug).toBeNull();
    expect(x.source).toBe('none');
    expect(x.reason).toBe('no-tenant');
  });

  it('never treats a reserved label as a store', () => {
    for (const label of ['www', 'api', 'admin', 'preview', 'assets']) {
      const x = r(`${label}.${BASE}`);
      expect(x.slug, label).toBeNull();
      expect(x.source, label).toBe('none');
    }
  });

  it('normalises case, port and trailing dot', () => {
    expect(normaliseHostname('Velora-Hair.Anaxx-Storefront-Preview.Pages.Dev.:443'))
      .toBe('velora-hair.anaxx-storefront-preview.pages.dev');
    const x = r('VELORA-HAIR.anaxx-storefront-preview.pages.dev:443');
    expect(x.slug).toBe('velora-hair');
    expect(x.host).toBe('velora-hair.anaxx-storefront-preview.pages.dev');
  });

  it('rejects empty and IPv6 hosts without throwing', () => {
    for (const bad of ['', '   ', '[::1]', '[2001:db8::1]:443']) {
      const x = r(bad);
      expect(x.slug, bad).toBeNull();
      expect(x.source, bad).toBe('none');
    }
    expect(r(null as unknown as string).slug).toBeNull();
  });

  it('treats a foreign host as unknown, not as a store', () => {
    const x = r('shop.example.com', '/s/velora-hair');
    expect(x.slug).toBe('velora-hair');
    expect(x.host).toBe('shop.example.com');
    const bare = r('shop.example.com');
    expect(bare.slug).toBeNull();
    expect(bare.source).toBe('none');
  });

  it('accepts <slug>.localhost for local development', () => {
    expect(r('velora-hair.localhost:8788').slug).toBe('velora-hair');
    expect(r('localhost:8788').slug).toBeNull();
  });
});

describe('path resolution', () => {
  it('resolves /s/<slug>', () => {
    const x = r(BASE, '/s/neria-skin');
    expect(x.slug).toBe('neria-skin');
    expect(x.source).toBe('path');
  });

  it('resolves a trailing slash and keeps the query string inert', () => {
    const x = r(BASE, '/s/neria-skin/', 'utm_source=ig');
    expect(x.slug).toBe('neria-skin');
    expect(x.preview).toBe(false);
  });

  it('case-folds a path slug (documented behaviour)', () => {
    const x = r(BASE, '/s/VELORA');
    expect(x.slug).toBe('velora');
    expect(x.malformed).toBe(false);
  });

  it('marks a malformed slug as malformed instead of guessing', () => {
    for (const bad of ['/s/..%2f..%2fetc', '/s/velora--hair', '/s/-x', '/s/x y', '/s/%3Cscript%3E']) {
      const x = r(BASE, bad);
      expect(x.slug, bad).toBeNull();
      expect(x.malformed, bad).toBe(true);
      expect(x.reason, bad).toBe('malformed-slug');
    }
  });

  it('ignores a path that is not a store path', () => {
    const x = r(BASE, '/about');
    expect(x.source).toBe('none');
    expect(x.reason).toBe('no-tenant');
  });

  it('treats an empty /s/ as malformed, not as the store list', () => {
    const x = r(BASE, '/s/');
    expect(x.slug).toBeNull();
    expect(x.malformed).toBe(true);
    expect(x.reason).toBe('malformed-slug');
  });

  it('path wins over subdomain (explicit beats ambient)', () => {
    const x = r('velora-hair.anaxx-storefront-preview.pages.dev', '/s/neria-skin');
    expect(x.slug).toBe('neria-skin');
    expect(x.source).toBe('path');
  });

  it('refuses a slug longer than 63 characters', () => {
    expect(r(BASE, '/s/' + 'a'.repeat(64)).slug).toBeNull();
    expect(r(BASE, '/s/' + 'a'.repeat(63)).slug).toBe('a'.repeat(63));
  });
});

describe('query / preview resolution', () => {
  it('resolves ?store=<slug>&preview=1', () => {
    const x = r(BASE, '/', '?store=glow-beauty&preview=1');
    expect(x.slug).toBe('glow-beauty');
    expect(x.source).toBe('query');
    expect(x.preview).toBe(true);
  });

  it('?store= without preview is not a tenant escape hatch, but still resolves', () => {
    const x = r(BASE, '/', '?store=glow-beauty');
    expect(x.preview).toBe(false);
    expect(x.slug).toBe('glow-beauty');
  });

  it('flags a malformed ?store=', () => {
    const x = r(BASE, '/', '?store=%2e%2e%2fsecret&preview=1');
    expect(x.slug).toBeNull();
    expect(x.malformed).toBe(true);
  });

  it('ignores ?tier= unless preview is on', () => {
    expect(r(BASE, '/s/velora-hair', '?tier=growth').tierOverride).toBeNull();
    expect(r(BASE, '/s/velora-hair', '?tier=growth&preview=1').tierOverride).toBe('growth');
    expect(r(BASE, '/s/velora-hair', '?tier=bogus&preview=1').tierOverride).toBeNull();
  });

  it('rejects a non-1 preview value', () => {
    expect(r(BASE, '/s/velora-hair', '?preview=0').preview).toBe(false);
    expect(r(BASE, '/s/velora-hair', '?preview=true').preview).toBe(false);
    expect(r(BASE, '/s/velora-hair', '?preview=1').preview).toBe(true);
  });
});

describe('slug grammar', () => {
  it('matches only lowercase kebab slugs', () => {
    for (const good of ['a', 'velora-hair', 'neria-skin-starter', 'x1-y2']) {
      expect(SLUG_RE.test(good), good).toBe(true);
    }
    for (const bad of ['Velora', 'velora_hair', '-x', 'x-', 'x--y', 'x y', '']) {
      expect(SLUG_RE.test(bad), bad).toBe(false);
    }
  });
});
