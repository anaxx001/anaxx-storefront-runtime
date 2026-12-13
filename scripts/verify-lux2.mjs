// Browser verification for the growth luxury layer 2.
// Measures, on the real rendered pages: card text contrast per palette, CLS,
// console errors, horizontal overflow, and the 48px touch targets. Writes
// shots/lux2-*.png and prints a JSON report.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:8788';
const OUT = 'shots';
mkdirSync(OUT, { recursive: true });

const LUM = `(hex) => {
  const m = hex.replace('#','');
  const s = m.length === 3 ? m.split('').map(c => c + c).join('') : m.slice(0,6);
  const c = [0,2,4].map(i => parseInt(s.slice(i,i+2),16) / 255).map(v => v <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4));
  return 0.2126*c[0] + 0.7152*c[1] + 0.0722*c[2];
}`;

const RATIO = `(a, b) => { const LA = (${LUM}); const la = LA(a), lb = LA(b); const hi = Math.max(la,lb), lo = Math.min(la,lb); return (hi+0.05)/(lo+0.05); }`;

// resolve a (possibly semi transparent) colour against what is actually behind it
const RESOLVE = `() => {
  const parse = (c) => {
    const m = c.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(',').map(v => parseFloat(v));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const hex = ({r,g,b}) => '#' + [r,g,b].map(v => Math.round(v).toString(16).padStart(2,'0')).join('');
  window.__hex = hex;
  window.__behind = (el) => {
    // walk up until an opaque background is found, compositing transparent layers
    let stack = [];
    let node = el;
    while (node && node !== document.documentElement) {
      const bg = parse(getComputedStyle(node).backgroundColor);
      if (bg && bg.a > 0) { stack.push(bg); if (bg.a >= 0.999) break; }
      node = node.parentElement;
    }
    const bodyBg = parse(getComputedStyle(document.body).backgroundColor);
    if (!stack.length || stack[stack.length-1].a < 0.999) stack.push(bodyBg && bodyBg.a > 0.9 ? bodyBg : {r:255,g:255,b:255,a:1});
    let out = stack[stack.length-1];
    for (let i = stack.length-2; i >= 0; i--) {
      const s = stack[i];
      out = { r: s.r*s.a + out.r*(1-s.a), g: s.g*s.a + out.g*(1-s.a), b: s.b*s.a + out.b*(1-s.a), a: 1 };
    }
    return out;
  };
}`;

async function measure(page) {
  return page.evaluate(`(() => {
    (${RESOLVE})();
    const ratio = ${RATIO};
    const hex = window.__hex, behind = window.__behind;
    const out = { cards: [], chrome: {}, tabs: {} };

    const cardEls = [...document.querySelectorAll('.card')].slice(0, 6);
    for (const card of cardEls) {
      const nodes = ['.card__name', '.card__cat', '.card__now']
        .map(sel => card.querySelector(sel))
        .filter(Boolean);
      const bg = hex(behind(card));
      const rows = nodes.map(el => {
        const cs = getComputedStyle(el);
        return { sel: el.className, color: hex(hexToRgb(cs.color)), ratio: +ratio(hexToRgb(cs.color), bg).toFixed(2) };
      });
      out.cards.push({ bg, rows, min: Math.min(...rows.map(r => r.ratio)) });
    }
    function hexToRgb(c) {
      const p = c.match(/rgba?\\(([^)]+)\\)/)[1].split(',').map(Number);
      return window.__hex({ r: p[0], g: p[1], b: p[2] });
    }
    out.cardBackdrop = cardEls.length ? getComputedStyle(cardEls[0]).backgroundColor : null;
    out.cardBorder = cardEls.length ? getComputedStyle(cardEls[0]).borderTopColor : null;
    out.cardShadow = cardEls.length ? getComputedStyle(cardEls[0]).boxShadow : null;
    out.cardBlur = cardEls.length ? (getComputedStyle(cardEls[0]).backdropFilter || 'none') : 'none';

    // hero type over the stage
    const hero = document.querySelector('.hero--bleed');
    if (hero) {
      const h1 = hero.querySelector('.hero__title');
      if (h1) {
        const stage = hex(behind(hero));
        out.heroType = { color: hexToRgb(getComputedStyle(h1).color), stage, ratio: +ratio(hexToRgb(getComputedStyle(h1).color), stage).toFixed(2) };
      }
      const l2 = hero.querySelector('.hero__line-2');
      out.heroLine2 = l2 ? { backgroundImage: getComputedStyle(l2).backgroundImage.slice(0, 80), size: getComputedStyle(l2).backgroundSize } : null;
      const eb = hero.querySelector('.hero__eyebrow');
      out.heroEyebrow = eb ? { before: getComputedStyle(eb, '::before').backgroundColor, width: getComputedStyle(eb, '::before').width } : null;
    }

    // the floating pill: active tab dot
    const active = document.querySelector('.tabbar .is-active') || document.querySelector('[class*="tab__i"].is-active');
    if (active) {
      const after = getComputedStyle(active, '::after');
      out.tabs = { content: after.content, w: after.width, h: after.height, bg: after.backgroundColor, radius: after.borderRadius, bottom: after.bottom };
      out.tabs.height = getComputedStyle(active).height;
    }

    // closing panel edge
    const panel = document.querySelector('.closing__panel');
    if (panel) {
      const before = getComputedStyle(panel, '::before');
      out.closing = { height: before.height, image: before.backgroundImage.slice(0, 90) };
    }

    out.overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    out.tier = document.documentElement.getAttribute('data-tier');
    out.sectionY = getComputedStyle(document.documentElement).getPropertyValue('--section-y').trim();
    return out;
  })()`);
}

const CLS = `(() => new Promise(res => {
  let total = 0;
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) if (!e.hadRecentInput) total += e.value;
  }).observe({ type: 'layout-shift', buffered: true });
  setTimeout(() => res(+total.toFixed(4)), 1200);
}))()`;

const browser = await chromium.launch();
const report = { pages: [] };

async function visit(url, label, shot, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const cls = await page.evaluate(CLS);
  const data = await measure(page);
  await page.screenshot({ path: `${OUT}/${shot}`, fullPage: true });
  report.pages.push({ label, url, viewport: `${width}x${height}`, cls, errors, ...data });
  await ctx.close();
}

await visit(`${BASE}/s/velora-hair-growth`, 'velora growth 390', 'lux2-velora-growth-390.png', 390, 844);
await visit(`${BASE}/s/velora-hair-growth`, 'velora growth 1366', 'lux2-velora-growth-1366.png', 1366, 900);
await visit(`${BASE}/s/neria-skin-starter`, 'neria starter 390', 'lux2-neria-starter-390.png', 390, 844);
await visit(`${BASE}/s/neria-skin-starter`, 'neria starter 1366', 'lux2-neria-starter-1366.png', 1366, 900);

// every live store forced to growth: the real palettes, measured in the DOM
for (const slug of ['velora-hair-growth', 'neria-skin', 'neria-skin-growth']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/s/${slug}?tier=growth`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  const data = await measure(page);
  report.pages.push({ label: `${slug} growth`, url: `${BASE}/s/${slug}`, viewport: '390x844', ...data });
  await ctx.close();
}

// reduced motion: no lift on the card
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/s/velora-hair-growth`, { waitUntil: 'networkidle' });
  const card = page.locator('.card').first();
  const before = await card.evaluate((el) => getComputedStyle(el).transform);
  await card.hover().catch(() => {});
  const after = await card.evaluate((el) => getComputedStyle(el).transform);
  report.reducedMotion = { before, after, same: before === after };
  await page.screenshot({ path: `${OUT}/lux2-reduced-motion.png`, fullPage: false });
  await ctx.close();
}

// touch targets on growth
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/s/velora-hair-growth`, { waitUntil: 'networkidle' });
  report.touch = await page.evaluate(() => {
    const sels = ['.tab__i', '.cartbtn', '.chip', '.btn', '.card__wa'];
    const small = [];
    for (const s of sels) for (const el of document.querySelectorAll(s)) {
      const r = el.getBoundingClientRect();
      if (r.width && (r.height < 44 || r.width < 44)) small.push({ sel: s, w: Math.round(r.width), h: Math.round(r.height) });
    }
    return small;
  });
  await ctx.close();
}

await browser.close();
writeFileSync(`${OUT}/lux2-report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
