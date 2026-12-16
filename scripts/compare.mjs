/**
 * Section-by-section geometry: the local fixture against the reference, same
 * viewport, so differences are measured rather than guessed from a screenshot.
 */
import { chromium } from 'playwright';

const URLS = { local: 'http://127.0.0.1:4321/home.html', ref: 'https://anaxx-wig-growth.pages.dev/' };

const probe = () => {
  const px = (v) => Math.round(parseFloat(v) || 0);
  const pick = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const c = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      h: Math.round(r.height), w: Math.round(r.width),
      display: c.display, cols: c.gridTemplateColumns, gap: c.gap,
      pad: `${c.paddingTop}/${c.paddingRight}/${c.paddingBottom}/${c.paddingLeft}`,
      fs: c.fontSize, lh: c.lineHeight, family: c.fontFamily.split(',')[0],
    };
  };
  return {
    announce: pick('.announce'),
    header: pick('.site-header'),
    hero: pick('.hero'),
    heroH1: pick('.hero h1'),
    heroCtas: pick('.hero__ctas'),
    tiles: pick('.c-grid'),
    tile: pick('.c-tile'),
    marquee: pick('.marquee'),
    picks: pick('.picks'),
    pgrid: pick('.p-grid'),
    card: pick('.p-card'),
    promo: pick('.split-promo'),
    note: pick('.home-note'),
    footer: pick('.site-footer'),
    dock: pick('.mobile-dock'),
    headings: [...document.querySelectorAll('h1,h2')].map((h) => h.textContent.trim()).slice(0, 14),
    bodyScroll: document.documentElement.scrollHeight,
    fonts: [...new Set([...document.querySelectorAll('h1,h2,.p-card__name,.marquee')].map((e) => getComputedStyle(e).fontFamily.split(',')[0]))],
    cssVars: ['--espresso', '--bg', '--champagne', '--beige', '--font-display', '--font-body', '--radius']
      .reduce((acc, k) => ({ ...acc, [k]: getComputedStyle(document.documentElement).getPropertyValue(k).trim() }), {}),
  };
};

const browser = await chromium.launch();
const report = {};
for (const width of [390, 1366]) {
  for (const [name, url] of Object.entries(URLS)) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: width === 390, hasTouch: width === 390 });
    await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(700);
    report[`${name}@${width}`] = await page.evaluate(probe);
    await page.close();
  }
}
await browser.close();

for (const width of [390, 1366]) {
  console.log(`\n===== ${width}px =====`);
  const L = report[`local@${width}`];
  const R = report[`ref@${width}`];
  const keys = Object.keys(L).filter((k) => L[k] && typeof L[k] === 'object' && 'h' in L[k]);
  for (const k of keys) {
    const a = L[k]; const b = R[k];
    if (!b) { console.log(`${k}: local only`, JSON.stringify(a)); continue; }
    const diffs = [];
    if (Math.abs(a.h - b.h) > 4) diffs.push(`h ${a.h} vs ${b.h}`);
    if (a.cols !== b.cols) diffs.push(`cols "${a.cols}" vs "${b.cols}"`);
    if (a.gap !== b.gap) diffs.push(`gap ${a.gap} vs ${b.gap}`);
    if (a.pad !== b.pad) diffs.push(`pad ${a.pad} vs ${b.pad}`);
    if (Math.abs(parseFloat(a.fs) - parseFloat(b.fs)) > 0.5) diffs.push(`fs ${a.fs} vs ${b.fs}`);
    if (a.family !== b.family) diffs.push(`font ${a.family} vs ${b.family}`);
    console.log(`${k}: ${diffs.length ? diffs.join(' | ') : 'match'}`);
  }
  console.log('headings local:', JSON.stringify(L.headings));
  console.log('headings ref  :', JSON.stringify(R.headings));
  console.log('scroll local/ref:', L.bodyScroll, '/', R.bodyScroll);
  console.log('fonts local/ref:', JSON.stringify(L.fonts), '/', JSON.stringify(R.fonts));
  console.log('vars local:', JSON.stringify(L.cssVars));
  console.log('vars ref  :', JSON.stringify(R.cssVars));
}
