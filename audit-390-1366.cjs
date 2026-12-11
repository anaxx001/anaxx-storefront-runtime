
const { chromium } = require('playwright');

(async () => {
  const B = 'http://127.0.0.1:8788';
  const browser = await chromium.launch();
  const out = [];

  // ---------- 390 ----------
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await m.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(`${B}/s/velora-hair`, { waitUntil: 'networkidle' });

  const overflow = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  out.push(`390 overflow: scrollWidth=${overflow.sw} clientWidth=${overflow.cw} -> ${overflow.sw <= overflow.cw + 1 ? 'NO HORIZONTAL OVERFLOW' : 'OVERFLOW'}`);

  const btn = p.locator('[data-nav-open]');
  const box = await btn.boundingBox();
  out.push(`hamburger box: ${box ? `${Math.round(box.width)}x${Math.round(box.height)}` : 'NOT RENDERED'}`);
  out.push(`hamburger visible: ${await btn.isVisible()}`);
  out.push(`desktop nav display at 390: ${await p.locator('.head__nav').evaluate((el) => getComputedStyle(el).display)}`);
  out.push(`panel hidden attr before open: ${await p.locator('#navpanel').evaluate((el) => el.hidden)}`);

  await btn.click();
  await p.waitForTimeout(220);
  const opened = await p.evaluate(() => ({
    hidden: document.getElementById('navpanel').hidden,
    expanded: document.querySelector('[data-nav-open]').getAttribute('aria-expanded'),
    active: document.activeElement && document.activeElement.textContent.trim().slice(0, 20),
    bodyLocked: document.body.classList.contains('nav-open'),
    links: [...document.querySelectorAll('.navpanel__nav a')].map((a) => ({
      t: a.textContent.trim(), h: Math.round(a.getBoundingClientRect().height),
    })),
    closeBox: (() => { const r = document.querySelector('[data-nav-close]').getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; })(),
  }));
  out.push(`after open: hidden=${opened.hidden} aria-expanded=${opened.expanded} body.nav-open=${opened.bodyLocked} focus=${JSON.stringify(opened.active)}`);
  out.push(`panel links: ${opened.links.map((l) => `${l.t} (${l.h}px)`).join(', ')} | close button ${opened.closeBox}`);
  await p.screenshot({ path: '/tmp/shot-390-open.png' });

  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
  const esc = await p.evaluate(() => ({
    hidden: document.getElementById('navpanel').hidden,
    focusIsButton: document.activeElement === document.querySelector('[data-nav-open]'),
  }));
  out.push(`after Escape: panel hidden=${esc.hidden} focus returned to hamburger=${esc.focusIsButton}`);

  await btn.click(); await p.waitForTimeout(200);
  await p.locator('.navpanel__nav a', { hasText: 'Shop' }).first().click();
  await p.waitForTimeout(300);
  out.push(`after link tap: panel hidden=${await p.locator('#navpanel').evaluate((el) => el.hidden)}`);

  // reopen for a tap-target + trap read
  await btn.click(); await p.waitForTimeout(200);
  const small = await p.evaluate(() =>
    [...document.querySelectorAll('#navpanel a, #navpanel button')]
      .map((el) => { const r = el.getBoundingClientRect(); return { t: el.textContent.trim().slice(0, 18), w: Math.round(r.width), h: Math.round(r.height) }; })
      .filter((x) => x.h < 44 || x.w < 44));
  out.push(`targets under 44px in panel: ${small.length ? JSON.stringify(small) : 'none'}`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  await p.screenshot({ path: '/tmp/shot-390-closed.png', fullPage: false });

  // ---------- WhatsApp order button on a product ----------
  const orderLink = p.locator('a[href^="https://wa.me/"][href*="order"]');
  out.push(`product order buttons found: ${await orderLink.count()}`);
  const waHref = await orderLink.first().getAttribute('href');
  const decoded = decodeURIComponent(waHref.split('text=')[1] || '');
  out.push(`product WA href: ${waHref.slice(0, 78)}...`);
  out.push(`product WA decoded text: ${JSON.stringify(decoded)}`);

  let popupUrl = null;
  p.once('popup', async (pop) => { await pop.waitForLoadState('domcontentloaded').catch(() => {}); popupUrl = pop.url(); });
  const nav = p.waitForRequest((r) => r.url().startsWith('https://wa.me/') || r.url().includes('whatsapp'), { timeout: 6000 }).catch(() => null);
  await orderLink.first().click({ trial: false }).catch((e) => out.push(`click note: ${e.message.slice(0, 80)}`));
  const req = await nav;
  await p.waitForTimeout(1500);
  out.push(`tap fired request: ${req ? req.url().slice(0, 60) + '...' : 'none captured'} | popup: ${popupUrl ? popupUrl.slice(0, 60) + '...' : 'none'}`);
  out.push(`JS errors at 390: ${errs.length ? JSON.stringify(errs.slice(0, 3)) : 'none'}`);

  // ---------- 1366 ----------
  const d = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const q = await d.newPage();
  const derrs = [];
  q.on('pageerror', (e) => derrs.push(String(e)));
  await q.goto(`${B}/s/velora-hair`, { waitUntil: 'networkidle' });
  const desk = await q.evaluate(() => {
    const nav = document.querySelector('.head__nav');
    const btn = document.querySelector('[data-nav-open]');
    const panel = document.getElementById('navpanel');
    const links = [...nav.querySelectorAll('a')].map((a) => { const r = a.getBoundingClientRect(); return { t: a.textContent.trim(), y: Math.round(r.top), right: Math.round(r.right) }; });
    return {
      navDisplay: getComputedStyle(nav).display,
      navRows: new Set(links.map((l) => l.y)).size,
      navLinks: links.map((l) => l.t + '@y' + l.y).join(' '),
      btnDisplay: getComputedStyle(btn).display,
      panelDisplay: getComputedStyle(panel).display,
      headH: Math.round(document.querySelector('.head').getBoundingClientRect().height),
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    };
  });
  out.push(`1366: head__nav=${desk.navDisplay} rows=${desk.navRows} (${desk.navLinks})`);
  out.push(`1366: hamburger=${desk.btnDisplay} panel=${desk.panelDisplay} header height=${desk.headH}px overflow=${desk.sw <= desk.cw + 1 ? 'none' : 'OVERFLOW'}`);
  out.push(`1366: cart visible=${await q.locator('[data-cart-open]').first().isVisible()}, WA header cta visible=${await q.locator('.head__cta').first().isVisible()}`);
  await q.screenshot({ path: '/tmp/shot-1366.png' });
  out.push(`JS errors at 1366: ${derrs.length ? JSON.stringify(derrs.slice(0, 3)) : 'none'}`);

  await browser.close();
  console.log(out.join('\n'));
})();
