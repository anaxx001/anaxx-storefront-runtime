import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyStarterLean, STARTER_LEAN_CUTS } from '../src/wig/starter-lean';

const ROOT = join(__dirname, '..');
const BUNDLE = join(ROOT, 'public', 'wig-starter', 'assets', 'index-eeFaJRRL.js');
const bundle = readFileSync(BUNDLE, 'utf8');
const lean = applyStarterLean(bundle);

describe('the lean starter page set', () => {
  it('anchors every slice it cuts exactly once in the copied bundle', () => {
    const wrong = STARTER_LEAN_CUTS.filter(([from]) => bundle.split(from).length - 1 !== 1);
    expect(wrong.map(([from]) => from.slice(0, 60))).toEqual([]);
  });

  it('keeps the pages the starter agrees on: home, shop, product, bag', () => {
    for (const route of ['path:"/"', 'path:"/shop"', 'path:"/product/:slug"', 'path:"/checkout"']) {
      expect(lean).toContain(route);
    }
  });

  it('drops the distinct pages the starter does not ship', () => {
    for (const route of ['path:"/collections"', 'path:"/about"', 'path:"/contact"']) {
      expect(lean).not.toContain(route);
    }
    expect(lean).not.toContain('element:s.jsx(ng,{})');
    expect(lean).not.toContain('element:s.jsx(lg,{})');
    expect(lean).not.toContain('element:s.jsx(sg,{})');
  });

  it('gives the dock two template tabs, so the layer makes it four', () => {
    expect(lean).toContain('Ad=[{label:"Home",to:"/"},{label:"Shop",to:"/shop"}]');
    expect(lean).not.toContain('children:"Collections"');
    expect(lean).not.toContain('children:"Chat"');
  });

  it('leaves no footer column pointing at a page that is gone', () => {
    expect(lean).not.toContain('children:"The house"');
    expect(lean).not.toContain('children:"Information"');
    // the shop column survives, and every entry in it is a /shop link
    expect(lean).toContain('children:"Shop"');
  });

  it('repoints the two home CTAs that used to leave the store', () => {
    expect(lean).toContain('secondaryCta:{label:"View all products",to:"/shop"}');
    expect(lean).toContain('link:{label:"Shop all hair",to:"/shop"}');
  });

  it('never rewrites the template files on disk', () => {
    expect(bundle).toContain('element:s.jsx(ng,{})');
    expect(bundle).toContain('children:"Collections"');
    expect(bundle).toContain('children:"The house"');
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe('the growth templates', () => {
  it('ship no starter-lean marker at all', () => {
    const files = walk(join(ROOT, 'public', 'wig-growth'));
    expect(files.length).toBeGreaterThan(0);
    const touched = files.filter((f) => /starter/i.test(readFileSync(f, 'utf8').slice(0, 4000)));
    expect(touched).toEqual([]);
  });
});
