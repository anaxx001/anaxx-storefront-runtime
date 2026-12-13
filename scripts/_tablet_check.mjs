/** Tablet sweep: 768x1024, 1024x768, 834x1112 on marketing + runtime. */
import { chromium } from 'playwright';

const SIZES = [
  [768, 1024],
  [1024, 768],
  [834, 1112],
];
const PAGES = [
  ['m-home', 'https://anaxx-commerce.pages.dev/'],
  ['m-pack', 'https://anaxx-commerce.pages.dev/pack/'],
  ['m-apply', 'https://anaxx-commerce.pages.dev/apply/'],
  ['m-intake', 'https://anaxx-commerce.pages.dev/intake/'],
  ['r-growth', 'https://anaxx-storefront-preview.pages.dev/s/velora-hair-growth'],
  ['r-starter', 'https://anaxx-storefront-preview.pages.dev/s/neria-skin-starter'],
];

const probe = () => {
  const de = document.documentElement;
  const overflow = de.scrollWidth - de.clientWidth;
  const wide = [];
  if (overflow > 1) {
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      if (r.right > de.clientWidth + 1 || r.left < -1) {
        const cs = getComputedStyle(el);
        if (cs.position === 'fixed') continue;
        wide.push(`${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]} ${Math.round(r.left)}..${Math.round(r.right)}`);
        if (wide.length > 4) break;
      }
    }
  }
  const rect = (s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return { t: r.top + scrollY, b: r.bottom + scrollY, l: r.left, r: r.right };
  };
  const overlaps = [];
  const pairs = [
    ['header', 'hero'],
    ['header', 'main'],
    ['main', 'footer'],
  ];
  for (const [a, b] of pairs) {
    const A = rect(a), B = rect(b);
    if (!A || !B) continue;
    if (A.b > B.t + 2 && A.t < B.b - 2 && A.r > B.l && A.l < B.r) overlaps.push(`${a}/${b}`);
  }
  // fixed bars vs page content at their own y
  const bar = document.querySelector('.tabbar');
  if (bar) {
    const br = bar.getBoundingClientRect();
    if (br.left < 0 || br.right > de.clientWidth + 1) overlaps.push('tabbar off-screen');
  }
  const imgs = [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.currentSrc || i.src);
  const taps = [];
  for (const el of document.querySelectorAll('a, button, [role=button], input, select')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    taps.push(Math.min(r.width, r.height));
  }
  taps.sort((a, b) => a - b);
  const body = getComputedStyle(document.body).fontSize;
  // body copy: the paragraph with the most text
  let fontSz = parseFloat(body);
  const ps = [...document.querySelectorAll('p, li')].map((p) => [parseFloat(getComputedStyle(p).fontSize), (p.textContent || '').trim().length]);
  const big = ps.filter((x) => x[1] > 80).sort((a, b) => b[1] - a[1])[0];
  if (big) fontSz = big[0];
  const barStyle = bar
    ? { radius: getComputedStyle(bar).borderRadius, left: getComputedStyle(bar).left }
    : null;
  return {
    overflow,
    wide: wide.slice(0, 3),
    overlaps,
    broken: imgs.slice(0, 5),
    tapsUnder44: taps.filter((t) => t < 44).length,
    tapsTotal: taps.length,
    smallestTap: taps.length ? Math.round(taps[0]) : null,
    bodyFont: body,
    copyFont: fontSz,
    barStyle,
    title: document.title,
  };
};

const br = await chromium.launch();
const out = [];
for (const [name, url] of PAGES) {
  for (const [w, h] of SIZES) {
    const ctx = await br.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 120)));
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 120)));
    let status = null;
    try {
      const res = await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
      status = res?.status();
      await page.evaluate(async () => {
        const step = innerHeight * 0.8;
        for (let y = 0; y < document.body.scrollHeight; y += step) {
          scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
        scrollTo(0, 0);
        await new Promise((r) => setTimeout(r, 150));
      });
      await page.waitForTimeout(300);
      const m = await page.evaluate(probe);
      await page.screenshot({ path: `shots/tablet-${name}-${w}x${h}.png`, fullPage: true });
      out.push({ page: name, size: `${w}x${h}`, status, ...m, consoleErrors: errors.length, errs: errors.slice(0, 3) });
    } catch (e) {
      out.push({ page: name, size: `${w}x${h}`, status, fail: String(e).slice(0, 160), consoleErrors: errors.length });
    }
    await ctx.close();
  }
}
await br.close();
console.log(JSON.stringify(out, null, 1));
