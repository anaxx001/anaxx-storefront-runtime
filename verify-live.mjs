import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'https://anaxx-storefront-preview.pages.dev';
const TARGETS = [
  { slug: '/s/velora-hair-growth', tag: 'lux-growth', tier: 'growth' },
  { slug: '/s/neria-skin-starter', tag: 'lux-starter', tier: 'starter' },
];
const SIZES = [
  ['390', 390, 844],
  ['1366', 1366, 900],
];

fs.mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ args: ['--no-sandbox', '--enable-gpu-rasterization'] });
const report = {};

async function scrape(p) {
  return p.evaluate(() => {
    const r = (el) => (el ? el.getBoundingClientRect() : null);
    const logo = document.querySelector('.brand__logo');
    const lcs = logo ? getComputedStyle(logo) : null;
    const lb = r(logo);
    const head = document.querySelector('.head');
    const hb = r(head);
    const title = document.querySelector('.hero__title');
    const tb = r(title);
    const chip = document.querySelector('.brand__word') || document.querySelector('.brand__name');
    const cb = r(chip);
    const cs = chip ? getComputedStyle(chip) : null;
    const badge = document.querySelector('.demobadge');
    const bb = r(badge);
    const bcs = badge ? getComputedStyle(badge) : null;
    const tabbar = document.getElementById('tabbar');
    const tcs = tabbar ? getComputedStyle(tabbar) : null;
    const tbb = r(tabbar);
    const headAfter = head ? getComputedStyle(head, '::after') : null;
    const footAfter = document.querySelector('.foot') ? getComputedStyle(document.querySelector('.foot'), '::before') : null;
    const media = document.querySelector('.card__media') || document.querySelector('.card img');
    const mb = r(media);
    const tier = document.documentElement.getAttribute('data-tier');
    const lh = cs ? parseFloat(cs.lineHeight) : 0;
    const lines = cs ? Math.round(cb.height / lh) : 0;
    const overlaps = (a, z) => !!a && !!z && !(a.right <= z.left || a.left >= z.right || a.bottom <= z.top || a.top >= z.bottom);
    return {
      tier,
      logo: lcs ? {
        radius: lcs.borderRadius,
        w: Math.round(lb.width),
        h: Math.round(lb.height),
        fit: lcs.objectFit,
        src: logo.currentSrc.split('/').pop(),
      } : null,
      name: {
        text: chip ? chip.textContent.trim() : null,
        lines,
        lineHeight: lh,
        height: Math.round(cb.height),
        width: Math.round(cb.width),
        wrap: cs ? cs.textWrap || cs.whiteSpace : null,
        clamp: cs ? cs.webkitLineClamp : null,
      },
      headerBottom: Math.round(hb.bottom),
      heroTitleTop: tb ? Math.round(tb.top) : null,
      clearsHero: tb ? Math.round(hb.bottom) <= Math.round(tb.top) : null,
      badge: bb ? {
        left: Math.round(bb.left),
        bottomGap: Math.round(window.innerHeight - bb.bottom),
        width: Math.round(bb.width),
        height: Math.round(bb.height),
        right: Math.round(bb.right),
        pointerEvents: bcs.pointerEvents,
        opacity: bcs.opacity,
        radius: bcs.borderRadius,
        text: badge.textContent.trim(),
        whiteSpace: bcs.whiteSpace,
      } : null,
      tabbar: tbb ? {
        display: tcs.display,
        top: Math.round(tbb.top),
        left: Math.round(tbb.left),
        right: Math.round(tbb.right),
        bottom: Math.round(tbb.bottom),
      } : null,
      badgeHitsTabbar: overlaps(bb, tbb && tcs.display !== 'none' ? tbb : null),
      hairline: headAfter ? {
        content: headAfter.content,
        background: headAfter.backgroundImage.slice(0, 80),
        borderBottom: getComputedStyle(head).borderBottomColor,
      } : null,
      footLine: footAfter ? footAfter.backgroundImage.slice(0, 40) : null,
      cardMedia: mb ? { w: Math.round(mb.width), h: Math.round(mb.height), ratio: +(mb.height / mb.width).toFixed(3) } : null,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    };
  });
}

for (const t of TARGETS) {
  for (const [size, w, h] of SIZES) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 860, hasTouch: w < 860 });
    const p = await ctx.newPage();
    const errs = [];
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', (e) => errs.push('pageerror: ' + String(e)));
    p.on('requestfailed', (r) => errs.push('reqfail: ' + r.url() + ' ' + (r.failure() || {}).errorText));
    await p.goto(BASE + t.slug, { waitUntil: 'load' });
    await p.waitForTimeout(900);
    const data = await scrape(p);
    await p.screenshot({ path: `shots/${t.tag}-${size}.png`, fullPage: false });
    if (size === '390') await p.screenshot({ path: `shots/${t.tag}-390-full.png`, fullPage: true });
    report[`${t.tag}-${size}`] = { ...data, errors: errs };
    await ctx.close();
  }
}

// the long name store, mobile
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('pageerror: ' + String(e)));
  p.on('requestfailed', (r) => errs.push('reqfail: ' + r.url()));
  await p.goto(BASE + '/s/scarves-by-nita', { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  const data = await scrape(p);
  await p.screenshot({ path: 'shots/lux-longname-390.png', fullPage: false });
  report['longname-390'] = { ...data, errors: errs };
  await ctx.close();
}

// the marketing site header, desktop + 3x phone
{
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.goto('https://anaxx-commerce.pages.dev/', { waitUntil: 'load' });
  await p.waitForTimeout(600);
  report['marketing-1366'] = await p.evaluate(() => {
    const img = document.getElementById('brand-logo');
    const cs = getComputedStyle(img);
    const r = img.getBoundingClientRect();
    return { radius: cs.borderRadius, w: Math.round(r.width), h: Math.round(r.height), currentSrc: img.currentSrc.split('/').pop(), border: cs.borderTopWidth + ' ' + cs.borderTopColor };
  });
  await p.screenshot({ path: 'shots/lux-marketing-header-1366.png', clip: { x: 0, y: 0, width: 1366, height: 120 } });
  await ctx.close();
}
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true });
  const p = await ctx.newPage();
  await p.goto('https://anaxx-commerce.pages.dev/', { waitUntil: 'load' });
  await p.waitForTimeout(600);
  report['marketing-390-3x'] = await p.evaluate(() => {
    const img = document.getElementById('brand-logo');
    const r = img.getBoundingClientRect();
    return { w: Math.round(r.width), currentSrc: img.currentSrc.split('/').pop(), natural: img.naturalWidth };
  });
  await ctx.close();
}

await b.close();
fs.writeFileSync('shots/report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
