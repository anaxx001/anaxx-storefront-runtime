import { chromium } from 'playwright';

const BASE = 'https://anaxx-storefront-preview.pages.dev';
const b = await chromium.launch({ args: ['--no-sandbox'] });
const out = {};

for (const [slug, tag] of [
  ['velora-hair-growth', 'growth'],
  ['neria-skin-starter', 'starter'],
]) {
  const ctx = await b.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await p.goto(`${BASE}/s/${slug}`, { waitUntil: 'load' });
  await p.waitForSelector('#tabbar');

  const m = await p.evaluate(() => {
    const bar = document.getElementById('tabbar');
    const r = bar.getBoundingClientRect();
    const cs = getComputedStyle(bar);
    const tabs = [...bar.querySelectorAll('.tab__i')].map((t) => {
      const tr = t.getBoundingClientRect();
      return {
        label: t.querySelector('span:not(.tab__n)')?.textContent?.trim(),
        w: Math.round(tr.width),
        h: Math.round(tr.height),
        active: t.classList.contains('is-active'),
        color: getComputedStyle(t).color,
        bg: getComputedStyle(t).backgroundColor,
      };
    });
    const badge = document.querySelector('.demobadge');
    const br = badge ? badge.getBoundingClientRect() : null;
    return {
      radius: cs.borderRadius,
      bg: cs.backgroundColor,
      shadow: cs.boxShadow,
      blur: cs.backdropFilter || cs.webkitBackdropFilter,
      leftGap: Math.round(r.left),
      rightGap: Math.round(window.innerWidth - r.right),
      bottomGap: Math.round(window.innerHeight - r.bottom),
      width: Math.round(r.width),
      height: Math.round(r.height),
      display: cs.display,
      bodyPadBottom: getComputedStyle(document.body).paddingBottom,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      tabs,
      badge: br ? { bottom: Math.round(window.innerHeight - br.bottom), top: Math.round(window.innerHeight - br.top) } : null,
      pillTopFromBottom: Math.round(window.innerHeight - r.top),
    };
  });

  // active state follows scroll
  await p.evaluate(() => document.getElementById('categories')?.scrollIntoView());
  await p.waitForTimeout(600);
  const activeAfterScroll = await p.evaluate(() =>
    [...document.querySelectorAll('#tabbar .tab__i')]
      .filter((t) => t.classList.contains('is-active'))
      .map((t) => t.querySelector('span:not(.tab__n)')?.textContent?.trim())
  );

  // a tab tap works
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  await p.click('#tabbar [data-tab="categories"]');
  await p.waitForTimeout(700);
  const afterTap = await p.evaluate(() => ({
    y: Math.round(window.scrollY),
    catsTop: Math.round(document.getElementById('categories')?.getBoundingClientRect().top ?? 9999),
  }));

  await p.screenshot({ path: `shots/pill-${tag}-390.png` });

  // menu opens: the pill gets out of the way
  const menuBtn = await p.$('[data-nav-open]');
  let navOpenState = null;
  if (menuBtn) {
    await menuBtn.click();
    await p.waitForTimeout(400);
    navOpenState = await p.evaluate(() => {
      const bar = document.getElementById('tabbar');
      const cs = getComputedStyle(bar);
      return { transform: cs.transform, opacity: cs.opacity, pointer: cs.pointerEvents, bodyClass: document.body.className };
    });
    await p.screenshot({ path: `shots/pill-${tag}-navopen.png` });
    await p.keyboard.press('Escape');
  }

  out[tag] = { ...m, activeAfterScroll, afterTap, navOpenState, consoleErrors: errs };
  await ctx.close();
}

// desktop
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
const p = await ctx.newPage();
const errs = [];
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(`${BASE}/s/velora-hair-growth`, { waitUntil: 'load' });
const desk = await p.evaluate(() => {
  const bar = document.getElementById('tabbar');
  return {
    display: bar ? getComputedStyle(bar).display : 'missing',
    bodyPadBottom: getComputedStyle(document.body).paddingBottom,
    overflowX: document.documentElement.scrollWidth - window.innerWidth,
  };
});
await p.screenshot({ path: 'shots/pill-growth-1366.png' });
out.desktop = { ...desk, consoleErrors: errs };

await b.close();
console.log(JSON.stringify(out, null, 2));
