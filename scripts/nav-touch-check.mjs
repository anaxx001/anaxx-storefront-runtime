/**
 * Live touch check for the storefront mobile menu.
 *
 * Runs a real Chrome Android touch sequence (CDP Input.dispatchTouchEvent) at a
 * 390px viewport against whatever origin you point it at, and fails loudly if
 * the panel does not open, does not close on Escape, does not close on a link
 * tap, or if the page logs a console error.
 *
 *   PW_CHROME=/path/to/chrome node scripts/nav-touch-check.mjs https://host slug1 slug2
 */
import { chromium } from 'playwright';

const base = (process.argv[2] || 'https://anaxx-storefront-preview.pages.dev').replace(/\/$/, '');
const slugs = process.argv.slice(3);
if (!slugs.length) slugs.push('velora-hair-growth');

const UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const browser = await chromium.launch(
  process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {}
);

let failed = 0;
const line = (ok, label, extra = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? '  ' + extra : ''}`);
};

for (const slug of slugs) {
  const url = `${base}/s/${slug}`;
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: UA,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  const res = await page.goto(url, { waitUntil: 'networkidle' });
  console.log(`\n${url}  HTTP ${res?.status()}`);
  if (!res || res.status() !== 200) {
    line(false, `${slug}: page loads`, `HTTP ${res?.status()}`);
    await ctx.close();
    continue;
  }

  const script = await page.evaluate(() => {
    const s = document.querySelector('script[src*="app"]');
    return s ? s.getAttribute('src') : null;
  });
  line(/^\/assets\/app\.[0-9a-f]{8,}\.js$/.test(String(script)), `${slug}: content-addressed bundle`, String(script));

  const box = await page.locator('[data-nav-open]').boundingBox();
  line(!!box && box.width >= 44 && box.height >= 44, `${slug}: hamburger hit area >= 44px`, box ? `${Math.round(box.width)}x${Math.round(box.height)}` : 'missing');

  const cdp = await ctx.newCDPSession(page);
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const tapAt = async (pt) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pt.x, y: pt.y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(350);
  };
  const open = () =>
    page.evaluate(() => {
      const p = document.getElementById('navpanel');
      return !p.hasAttribute('hidden') && getComputedStyle(p).display !== 'none';
    });

  line((await open()) === false, `${slug}: panel starts closed`);
  await tapAt(at);
  const opened = await open();
  line(opened, `${slug}: touch tap opens the panel`);
  await page.screenshot({ path: `/tmp/live-${slug}-open.png` });

  if (opened) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    line((await open()) === false, `${slug}: Escape closes the panel`);

    await tapAt(at);
    const reopened = await open();
    line(reopened, `${slug}: tap reopens after Escape`);
    if (reopened) {
      const link = await page.locator('.navpanel__nav a').first().boundingBox();
      await tapAt({ x: link.x + link.width / 2, y: link.y + link.height / 2 });
      line((await open()) === false, `${slug}: link tap closes the panel`);
    }
  }

  line(errors.length === 0, `${slug}: zero console errors`, errors.length ? JSON.stringify(errors.slice(0, 3)) : '');
  await ctx.close();
}

await browser.close();
console.log(`\n${failed === 0 ? 'ALL PASS' : failed + ' FAILED'}`);
process.exit(failed === 0 ? 0 : 1);
