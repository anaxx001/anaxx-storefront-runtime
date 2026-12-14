import { chromium } from 'playwright';
const out = '/w/hosts/2/u/6ad9caeab7eab17991ca8669/workspace/wig-port/shots';
const browser = await chromium.launch();
const pages = [
  ['wig', 'http://127.0.0.1:8899/__fixture-wig.html'],
  ['ref', 'https://anaxx-wig-growth.pages.dev/'],
];
for (const [name, url] of pages) {
  for (const w of [390, 1366]) {
    const page = await browser.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2 });
    await page.goto(url, { waitUntil: 'load', timeout: 45000 });
    await page.waitForTimeout(2000);
    const secs = [
      ['hero', '.hero'],
      ['collections', '.c-grid'],
      ['cards', '.p-grid'],
    ];
    for (const [label, sel] of secs) {
      const el = await page.$(sel);
      if (!el) { console.log(name, w, label, 'MISSING'); continue; }
      await el.scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      await el.screenshot({ path: `${out}/${name}-${w}-${label}.png` });
      console.log(name, w, label, 'ok');
    }
    await page.close();
  }
}
await browser.close();
