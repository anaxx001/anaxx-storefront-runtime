import { chromium } from 'playwright';

const LONG = 'Scarves By Nita Luxe Collections';
const b = await chromium.launch({ args: ['--no-sandbox'] });

async function measure(page, w, h) {
  return page.evaluate(() => {
    const word = document.querySelector('.brand__word');
    const head = document.querySelector('.head');
    const title = document.querySelector('.hero__title');
    const ws = word ? getComputedStyle(word) : null;
    const wb = word ? word.getBoundingClientRect() : null;
    const lh = ws ? parseFloat(ws.lineHeight) : 0;
    const hb = head.getBoundingClientRect();
    const tb = title.getBoundingClientRect();
    return {
      name: word ? word.textContent.trim() : null,
      lines: lh ? Math.round((wb.height / lh) * 10) / 10 : null,
      wordH: Math.round(wb.height),
      wordW: Math.round(wb.width),
      lineClamp: ws ? ws.webkitLineClamp : null,
      textWrap: ws ? ws.textWrap || ws.textWrapMode : null,
      headerH: Math.round(hb.height),
      headVarH: getComputedStyle(document.documentElement).getPropertyValue('--head-h').trim(),
      headerBottom: Math.round(hb.bottom),
      heroTitleTop: Math.round(tb.top),
      clearance: Math.round(tb.top - hb.bottom),
      ellipsis: ws ? ws.textOverflow : null,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    };
  });
}

const out = {};
for (const [w, h, tag] of [[390, 844, '390'], [1366, 900, '1366']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 860, hasTouch: w < 860 });
  const p = await ctx.newPage();
  await p.goto('https://anaxx-storefront-preview.pages.dev/s/scarves-by-nita', { waitUntil: 'load' });
  await p.waitForTimeout(500);
  out['scarves-live-' + tag] = await measure(p);

  // inject the 40-char name the owner described and let headFit() re-measure
  await p.evaluate((n) => {
    const word = document.querySelector('.brand__word');
    word.textContent = n;
    word.setAttribute('title', n);
    word.setAttribute('data-long', '1');
    if (window.dispatchEvent) window.dispatchEvent(new Event('resize'));
  }, LONG);
  await p.waitForTimeout(400);
  out['scarves-long-' + tag] = await measure(p);
  await p.screenshot({ path: `shots/longname-${tag}.png` });
  await ctx.close();
}
await b.close();
console.log(JSON.stringify(out, null, 2));
