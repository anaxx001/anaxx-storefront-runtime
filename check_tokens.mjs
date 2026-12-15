import { chromium } from 'playwright';

const BASE = 'https://anaxx-storefront-preview.pages.dev';
const SLUGS = process.argv.slice(2);
const VARS = ['--forest', '--forest-deep', '--ivory', '--champagne', '--champagne-deep', '--espresso', '--ink', '--cream', '--accent', '--primary', '--surface'];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
for (const slug of SLUGS) {
  const res = await page.goto(`${BASE}/s/${slug}?preview=1`, { waitUntil: 'networkidle', timeout: 60000 });
  const status = res.status();
  const out = await page.evaluate((vars) => {
    const root = getComputedStyle(document.documentElement);
    const body = getComputedStyle(document.body);
    const o = {};
    for (const v of vars) o[v] = (root.getPropertyValue(v) || body.getPropertyValue(v) || '').trim();
    o.__marker = document.querySelector('[data-template], meta[name="x-anaxx-template"]')?.getAttribute('data-template')
      || document.querySelector('meta[name="x-anaxx-template"]')?.content || '';
    o.__links = [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.getAttribute('href')).join(' | ');
    o.__body = body.backgroundColor;
    return o;
  }, VARS);
  const hdrs = res.headers();
  console.log(JSON.stringify({ slug, status, render: hdrs['x-anaxx-render'] || '', store: hdrs['x-anaxx-store'] || '', ...out }, null, 1));
}
await browser.close();
