/** Verification for the wig motion + title layer. */
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const H = 'localhost:8788';
const OUT = '/w/hosts/3/u/6ad9caeab7eab17991ca8669/workspace/shots';
await mkdir(OUT, { recursive: true });

const CLS = () => {
  window.__cls = 0;
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
  }).observe({ type: 'layout-shift', buffered: true });
};

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const res = {};

async function open(width, { reduced = false, url } = {}) {
  const ctx = await browser.newContext({
    viewport: { width, height: width < 500 ? 844 : 900 },
    isMobile: width < 500,
    hasTouch: width < 500,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  await ctx.addInitScript(CLS);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 160)));
  return { ctx, p, errs };
}

const cs = (p, sel, props) =>
  p.evaluate(
    ([s, ps]) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const c = getComputedStyle(el);
      return Object.fromEntries(ps.map((k) => [k, c[k]]));
    },
    [sel, props],
  );

const shoot = async (p, name, full = true) => {
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
  return `${OUT}/${name}.png`;
};

/* ---------------------------------------------------------------- fixture */
{
  const url = `http://wig-fixture.${H}/`;
  const { p, ctx, errs } = await open(390, { url });
  await p.goto(url, { waitUntil: 'commit' }).catch(() => {});
  res.fixtureRest = await shoot(p, 'fixture-390-rest');
  await p.waitForSelector('.p-card', { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(50);
  res.fixtureEarly = await cs(p, '.p-card', ['opacity', 'transform']);
  await p.waitForTimeout(1100);
  res.fixturePost = await shoot(p, 'fixture-390-post');
  res.fixturePostCs = await cs(p, '.p-card', ['opacity', 'transform', 'transitionDuration']);
  res.title = await p.title();
  res.htmlClass = await p.evaluate(() => document.documentElement.className);
  res.layerLink = await p.evaluate(() => {
    const l = [...document.querySelectorAll('link[rel=stylesheet]')].map((n) => n.getAttribute('href'));
    return l;
  });
  res.layerScript = await p.evaluate(() => [...document.querySelectorAll('script')].map((s) => s.src).filter((s) => s.includes('__layer')));
  res.cls390 = await p.evaluate(() => Math.round(window.__cls * 10000) / 10000);

  /* mid-press: dispatch a real touchstart on the first product card */
  const box = await p.locator('.p-card').first().boundingBox();
  await p.dispatchEvent('.p-card', 'touchstart');
  await p.waitForTimeout(80);
  res.pressCs = await cs(p, '.p-card', ['transform', 'transitionDuration']);
  res.pressShot = await shoot(p, 'fixture-390-press', false);
  await p.dispatchEvent('.p-card', 'touchend').catch(() => {});
  await p.waitForTimeout(220);
  res.pressReleaseCs = await cs(p, '.p-card', ['transform']);
  res.boxStable = box && (await p.locator('.p-card').first().boundingBox());
  res.errs390 = errs;
  await ctx.close();
}

/* ------------------------------------------------------------ 1366 CLS */
{
  const url = `http://wig-fixture.${H}/`;
  const { p, ctx } = await open(1366, { url });
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(1600);
  res.shot1366 = await shoot(p, 'fixture-1366-post');
  res.cls1366 = await p.evaluate(() => Math.round(window.__cls * 10000) / 10000);
  await ctx.close();
}

/* ---------------------------------------------------------- reduced motion */
{
  const url = `http://wig-fixture.${H}/`;
  const { p, ctx } = await open(390, { reduced: true, url });
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  res.reducedCard = await cs(p, '.p-card', ['opacity', 'transform', 'transitionDuration']);
  res.reducedHero = await cs(p, '.hero__title, .hero__line, h1', ['opacity', 'transform']);
  res.reducedClasses = await p.evaluate(() => document.querySelectorAll('.anaxx-r,.anaxx-h,.anaxx-in').length);
  res.reducedShot = await shoot(p, 'fixture-390-reduced');
  await ctx.close();
}

/* -------------------------------------------------------- real wig store */
{
  const url = `http://velora-hair-growth.${H}/`;
  const { p, ctx } = await open(390, { url });
  const r = await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  res.veloraStatus = r?.status();
  res.veloraTitleApp = await p.title();
  res.veloraShot = await shoot(p, 'velora-390-post');
  res.veloraCards = await p.locator('.p-card').count();
  await ctx.close();

  const html = await (await fetch(url)).text();
  res.veloraHtmlTitle = (html.match(/<title>([^<]*)<\/title>/) || [])[1];
  res.veloraHairBoutique = (html.match(/Hair boutique/gi) || []).length;
  res.veloraLayer = (html.match(/__layer\/motion/g) || []).length;
  res.veloraHtmlClass = (html.match(/<html[^>]*class="([^"]*)"/) || [])[1];
  res.veloraHeader = [...(await fetch(url)).headers].filter(([k]) => k.startsWith('x-anaxx'));
}

/* ------------------------------------------------------------ starter */
{
  const url = `http://neria-skin-starter.${H}/`;
  const html = await (await fetch(url)).text();
  res.starterClass = (html.match(/<html[^>]*class="([^"]*)"/) || [])[1] ?? null;
  res.starterLayer = (html.match(/__layer\/motion|anaxx-m/g) || []).length;
  res.starterTitle = (html.match(/<title>([^<]*)<\/title>/) || [])[1];
  const { p, ctx } = await open(390, { url });
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(900);
  res.starterShot = await shoot(p, 'starter-390');
  await ctx.close();
}

await browser.close();
console.log(JSON.stringify(res, null, 1));
