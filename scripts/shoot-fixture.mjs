import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const out = '/w/hosts/2/u/6ad9caeab7eab17991ca8669/workspace/wig-port/shots';
mkdirSync(out, { recursive: true });

const targets = [
  ['wig', 'http://127.0.0.1:8899/__fixture-wig.html'],
  ['starter', 'http://127.0.0.1:8899/__fixture-starter.html'],
  ['ref', 'https://anaxx-wig-growth.pages.dev/'],
];

const browser = await chromium.launch();
for (const [name, url] of targets) {
  for (const [w, h] of [
    [390, 844],
    [1366, 900],
  ]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    try {
      await page.goto(url, { waitUntil: 'load', timeout: 45000 });
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${out}/${name}-${w}.png`, fullPage: true });
      const m = await page.evaluate(() => {
        const pick = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return {
            w: Math.round(r.width),
            h: Math.round(r.height),
            x: Math.round(r.x),
            fs: cs.fontSize,
            lh: cs.lineHeight,
            ff: cs.fontFamily.split(',')[0],
            fw: cs.fontWeight,
          };
        };
        return {
          docW: document.documentElement.scrollWidth,
          winW: window.innerWidth,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          cardName: pick('.p-card__name'),
          cardCat: pick('.p-card__cat'),
          cardPrice: pick('.p-card__price'),
          tile: pick('.c-tile'),
          tileName: pick('.c-tile__name'),
          grid: pick('.c-grid'),
          pGrid: pick('.p-grid'),
          heroTitle: pick('.hero__title'),
          heroEyebrow: pick('.hero__eyebrow'),
          secHead: pick('.section-head h2'),
          marquee: pick('.marquee li'),
          dock: pick('.mobile-dock a'),
          announce: pick('.announce__message'),
          cards: document.querySelectorAll('.p-card').length,
          tiles: document.querySelectorAll('.c-tile').length,
        };
      });
      console.log(name, w, JSON.stringify(m));
    } catch (e) {
      console.log(name, w, 'FAIL', e.message.split('\n')[0]);
    }
    await page.close();
  }
}
await browser.close();
