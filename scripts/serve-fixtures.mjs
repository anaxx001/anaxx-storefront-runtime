/**
 * Offline end-to-end harness: the built worker against an in-memory Supabase,
 * one store per template. Nothing touches the live database.
 *
 *   npm run build && node scripts/serve-fixtures.mjs 8790
 *   -> /s/fx-wig-starter  /s/fx-wig-growth  /s/fx-skin-starter  /s/fx-skin-growth
 *   FX_MODE=plain serves the same stores without any owner customisation.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('../dist/', import.meta.url).pathname;
const PORT = Number(process.argv[2] ?? 8790);
const PLAIN = process.env.FX_MODE === 'plain';
const POS = process.env.FX_POS ?? 'center';
const BLANK = process.env.FX_BLANK !== '0';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const ago = (h) => new Date(Date.now() - h * 3600_000).toISOString();
const img = (n) => `https://img.test/${n}.svg`;

const defs = [['fx-wig-starter', 'wig-starter', 'starter'], ['fx-wig-growth', 'wig', 'growth'], ['fx-skin-starter', 'skin-starter', 'starter'], ['fx-skin-growth', 'skin-growth', 'growth']];
export const stores = defs.map(([slug, template, tier], i) => {
  const theme = { preset: 'forest-cream', template, ...(BLANK ? { blankCopy: true } : {}) };
  if (!PLAIN) Object.assign(theme, {
    hero_image_url: img('hero-main'), hero_desktop_image_url: img('hero-desktop'), hero_mobile_image_url: img('hero-mobile'),
    wordmark_image_url: img('wordmark-fx'), ...(POS ? { wordmark_position: POS } : {}), favicon_url: img('favicon'),
    hero_card: { button_text: 'Order now', button_url: '/shop' },
    text_overrides: { 'Shop': 'Boutique', 'Add to bag': 'Take it', 'Add to Bag': 'Take it' },
  });
  return { id: `00000000-0000-4000-8000-00000000000${i + 1}`, slug, name: 'Fixture Store', tagline: null, logo_url: null, theme: JSON.stringify(theme), currency: 'NGN', whatsapp_number: '2348012345678', status: 'live', tier };
});
const products = stores.flatMap((s) => [
  ['Older Piece', 'Zeta Range', 240], ['Fresh Piece', 'Alpha Range', 2], ['Middle Piece', 'Alpha Range', 100],
].map(([name, category, hours], i) => ({
  id: `${s.id.slice(0, -2)}${s.id.slice(-1)}${i}`, store_id: s.id, name, description: 'Fixture description.', price: 15000, price_was: null, currency: 'NGN',
  category, image_url: img(`p${i}`), images: [img(`p${i}`)], stock_status: 'in_stock', is_visible: true, is_featured: true,
  is_new: name === 'Older Piece', sort_order: (i + 1) * 10, created_at: ago(hours),
})));
const categories = stores.flatMap((s) => ['Zeta Range', 'Alpha Range'].map((name, i) => ({ id: `c${i}-${s.id}`, store_id: s.id, name, display_order: i * 10, image_url: null })));

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' ? input : input.url);
  if (!url.hostname.endsWith('supabase.co')) return realFetch(input, init);
  const table = url.pathname.split('/').pop();
  const rows = { stores, store_products: products, store_categories: categories }[table] ?? [];
  let out = rows;
  for (const [k, v] of url.searchParams) if (v.startsWith('eq.')) out = out.filter((r) => String(r[k]) === v.slice(3));
  return new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json' } });
};

const worker = (await import(join(ROOT, '_worker.js'))).default;
const ASSETS = { async fetch(req) {
  const path = normalize(new URL(req.url).pathname).replace(/^\/+/, '');
  const file = join(ROOT, path || 'index.html');
  if (!file.startsWith(ROOT)) return new Response('no', { status: 403 });
  try { return new Response(await readFile(file), { headers: { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' } }); }
  catch { return new Response('not found', { status: 404 }); }
} };
createServer(async (req, res) => {
  try {
    const r = await worker.fetch(new Request(`http://${req.headers.host}${req.url}`, { method: req.method }), { ASSETS });
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) { res.writeHead(500); res.end(String(e.stack || e)); }
}).listen(PORT, '0.0.0.0', () => console.log(`fixtures on :${PORT}`));
