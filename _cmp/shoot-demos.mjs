import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = '/w/hosts/1/u/6ad9caeab7eab17991ca8669/workspace/asr/_cmp';
mkdirSync(OUT, { recursive: true });

const targets = [
  ['demo-velora-hair-starter', 'https://velora-hair-starter.pages.dev'],
  ['demo-velora-hair-growth', 'https://velora-hair-growth.pages.dev'],
  ['demo-neria-skin-starter', 'https://neria-skin-starter.pages.dev'],
  ['demo-neria-skin-growth', 'https://neria-skin-growth.pages.dev'],
  ['rt-velora', 'https://anaxx-storefront-preview.pages.dev/s/velora-hair-growth'],
  ['rt-neria', 'https://anaxx-storefront-preview.pages.dev/s/neria-skin'],
];

const widths = [
  ['390', { width: 390, height: 844 }, true],
  ['1366', { width: 1366, height: 900 }, false],
];

const browser = await chromium.launch({
  executablePath: '/w/hosts/1/u/6ad9caeab7eab17991ca8669/workspace/.pw-browsers/chromium-1148/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

const dump = {};

for (const [label, url] of targets) {
  for (const [w, viewport, isMobile] of widths) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile });
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    let status = 0;
    try {
      const res = await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 });
      status = res?.status() || 0;
    } catch (e) {
      console.log(label, w, 'GOTO FAIL', e.message);
    }
    await page.waitForTimeout(1500);
    // scroll through so lazy images load
    await page.evaluate(async () => {
      const h = document.documentElement.scrollHeight;
      for (let y = 0; y < h; y += 500) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
      window.scrollTo(0, 0);
      await new Promise(r => setTimeout(r, 300));
    });
    await page.waitForTimeout(800);
    const file = `${OUT}/${label}-${w}.png`;
    await page.screenshot({ path: file, fullPage: true });

    const info = await page.evaluate(() => {
      const foot = document.querySelector('footer');
      const px = (v) => v;
      const secs = [...document.querySelectorAll('main > section, main > div, body section')].slice(0, 20).map((s) => {
        const cs = getComputedStyle(s);
        return {
          cls: s.className && String(s.className).slice(0, 70),
          pt: cs.paddingTop, pb: cs.paddingBottom, mt: cs.marginTop, mb: cs.marginBottom,
          h: Math.round(s.getBoundingClientRect().height),
        };
      });
      // last 3 blocks before footer = the closing panel candidates
      const all = [...document.querySelectorAll('footer, main > *, body > div > *')];
      const idx = all.findIndex((e) => e.tagName === 'FOOTER');
      const tail = idx > 0 ? all.slice(Math.max(0, idx - 3), idx + 1) : all.slice(-4);
      return {
        docH: document.documentElement.scrollHeight,
        footHtml: foot ? foot.outerHTML.slice(0, 9000) : null,
        footCls: foot ? foot.className : null,
        footCols: foot ? getComputedStyle(foot.firstElementChild || foot).gridTemplateColumns : null,
        tail: tail.map((e) => ({ tag: e.tagName, cls: String(e.className).slice(0, 90), html: e.outerHTML.slice(0, 4000) })),
        secs,
      };
    });
    dump[`${label}-${w}`] = { url, status, errors: errs, ...info };
    console.log(label, w, 'status', status, 'errors', errs.length, 'h', info.docH);
    await ctx.close();
  }
}

writeFileSync(`${OUT}/demos-dump.json`, JSON.stringify(dump, null, 1));
await browser.close();
console.log('done');
