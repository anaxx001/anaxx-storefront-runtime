// Starter parity: the pre-change starter document against the post-change one.
// The stylesheet is inlined into every document, so raw bytes always differ;
// what must not differ is the markup that draws the page (once the inline
// sheet is stripped) and what a visitor actually sees (pixel diff).
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const BASE = 'http://127.0.0.1:8788';
const BEFORE = process.env.BEFORE || 'http://127.0.0.1:8789';

const CLS = `(() => new Promise(res => {
  let total = 0;
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) if (!e.hadRecentInput) total += e.value;
  }).observe({ type: 'layout-shift', buffered: true });
  setTimeout(() => res(+total.toFixed(4)), 1200);
}))()`;

const browser = await chromium.launch();
const report = { shots: [], cls: {} };

const targets = [
  ['starter-before', `${BEFORE}/s/neria-skin-starter`],
  ['starter-after', `${BASE}/s/neria-skin-starter`],
  ['growth-before', `${BEFORE}/s/velora-hair-growth`],
  ['growth-after', `${BASE}/s/velora-hair-growth`],
];

for (const [name, url] of targets) {
  for (const [w, h] of [[390, 844], [1366, 900]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      const step = window.innerHeight * 0.8;
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 90));
      }
      window.scrollTo(0, 0);
      await new Promise((r) => setTimeout(r, 250));
    });
    await page.waitForTimeout(900);
    const cls = await page.evaluate(CLS);
    const path = `shots/lux2-${name}-${w}.png`;
    await page.screenshot({ path, fullPage: true });
    report.shots.push({ name, w, path, errors });
    report.cls[`${name}-${w}`] = cls;
    await ctx.close();
  }
}

await browser.close();
writeFileSync('shots/lux2-parity.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
