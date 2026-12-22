/** Browser check of every template against scripts/serve-fixtures.mjs. */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:8790';
const SHOTS = process.env.SHOTS || '';
export const art = (route) => {
  const n = route.request().url().split('/').pop().split('?')[0].replace('.svg', '');
  const [w, h, c] = n.startsWith('wordmark') ? [300, 60, '#8a1c4a'] : n === 'favicon' ? [64, 64, '#c00'] : n.includes('desktop') ? [1600, 900, '#46607a'] : [800, 1000, n.includes('mobile') ? '#7a5a46' : '#668866'];
  return route.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${c}"/><text x="8" y="44" font-size="40" fill="#fff">${n}</text></svg>` });
};
const browser = await chromium.launch();
let failed = 0;
for (const slug of ['fx-wig-starter', 'fx-wig-growth', 'fx-skin-starter', 'fx-skin-growth']) {
  for (const [label, width, height] of [['mobile', 390, 844], ['desktop', 1366, 850]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
    await page.route('https://img.test/**', art);
    await page.goto(`${BASE}/s/${slug}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${slug}-${label}.png` });
    const r = await page.evaluate(() => {
      const box = (e) => e && e.getBoundingClientRect();
      const header = document.querySelector('header');
      const wm = header?.querySelector('.ax-wm, img[src*="wordmark"]');
      const wmBox = wm ? `${Math.round(wm.getBoundingClientRect().width)}x${Math.round(wm.getBoundingClientRect().height)}` : '';
      const overlaps = [];
      if (wm) for (const el of header.querySelectorAll('button, nav a')) {
        const a = box(wm), b = box(el);
        if (b.width && getComputedStyle(el).visibility !== 'hidden' && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) overlaps.push(el.textContent.trim() || el.getAttribute('aria-label'));
      }
      const hero = [...document.querySelectorAll('[class*=hero] img')].filter((i) => box(i).width > 100).map((i) => (i.currentSrc || i.src).split('/').pop() + (getComputedStyle(i).content.includes('hero-desktop') ? ' (css:hero-desktop)' : ''));
      const wa = document.querySelector('.ax-wa');
      return {
        wordmark: !!wm && box(wm).width > 20,
        wmBox,
        wordmarkCentre: wm ? Math.round(box(wm).left + box(wm).width / 2) : 0,
        overlaps,
        favicon: [...document.querySelectorAll('link[rel="icon"]')].pop()?.href.includes('favicon.svg?v='),
        hero,
        whatsappFixed: !!wa && getComputedStyle(wa).position === 'fixed' && box(wa).width > 0,
        newPills: document.querySelectorAll('.ax-new, .badge--new').length,
        orderLinksHidden: [...document.querySelectorAll('[class*=card] a[href*="wa.me"]')].filter((a) => getComputedStyle(a).display === 'none').length,
        cardButton: document.querySelector('.ax-card-btn')?.getAttribute('href') || null,
        overridden: /Boutique/i.test(document.body.textContent),
        sideScroll: document.documentElement.scrollWidth - innerWidth,
        categories: (document.body.textContent.match(/(Zeta|Alpha) Range/g) || []).slice(0, 2),
      };
    });
    const bad = [];
    if (!r.wordmark) bad.push('wordmark');
    const off = r.wordmarkCentre - width / 2;
    const POS = process.env.FX_POS ?? 'center';
    if (POS === 'center' && Math.abs(off) > 40) bad.push('not-centred');
    if (POS === 'left' && off > -10) bad.push('not-left');
    if (POS === 'right' && off < 10) bad.push('not-right');
    if (r.overlaps.length) bad.push('overlap');
    if (!r.favicon) bad.push('favicon');
    if (!r.overridden) bad.push('text-override');
    const wantHero = width < 900 ? 'hero-mobile' : 'hero-desktop';
    if (!r.hero.some((h) => h.includes(wantHero))) bad.push('hero-image');
    if (!r.whatsappFixed) bad.push('whatsapp');
    if (r.sideScroll > 1) bad.push('h-scroll');
    if (errors.length) bad.push('errors');
    if (bad.length) failed++;
    console.log(slug, label, bad.length ? `FAIL ${bad}` : 'ok', JSON.stringify(r), errors.slice(0, 4).join(' | '));
    await page.close();
  }
}
await browser.close();
process.exitCode = failed ? 1 : 0;
