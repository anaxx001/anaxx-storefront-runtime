/**
 * Local preview of the built worker, no wrangler needed.
 *
 *   node scripts/_preview.mjs            # 127.0.0.1:8788
 *   WIG_FIXTURE=true node scripts/_preview.mjs
 *
 * Serves dist/_worker.js through node:http and implements the one binding the
 * worker needs (ASSETS) by reading dist/ off disk, with the same content types.
 * WIG_FIXTURE=true additionally serves the preview-only fixture store, which has
 * no database row, at http://127.0.0.1:8788/s/wig-fixture.
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const PORT = Number(process.env.PORT || 8788);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
};

/** dist/<pathname>, refusing anything that escapes dist. */
async function assetFetch(request) {
  const url = new URL(request.url);
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(dist, p);
  if (!file.startsWith(dist)) return new Response('forbidden', { status: 403 });
  try {
    const s = await stat(file);
    if (!s.isFile()) return new Response('not found', { status: 404 });
    const body = await readFile(file);
    const type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
    return new Response(body, { status: 200, headers: { 'content-type': type } });
  } catch {
    return new Response('not found', { status: 404 });
  }
}

const worker = (await import(path.join(dist, '_worker.js'))).default;
const env = { ASSETS: { fetch: assetFetch }, WIG_FIXTURE: process.env.WIG_FIXTURE ?? '' };

const server = createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const url = `http://${req.headers.host ?? `127.0.0.1:${PORT}`}${req.url}`;
  const request = new Request(url, {
    method: req.method,
    headers: req.headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
  });
  try {
    const out = await worker.fetch(request, env);
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
  } catch (err) {
    console.error(err);
    res.writeHead(500, { 'content-type': 'text/plain' });
    res.end(`preview error: ${String(err && err.stack ? err.stack : err)}`);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`preview on http://127.0.0.1:${PORT} (WIG_FIXTURE=${env.WIG_FIXTURE || 'off'})`);
  if (env.WIG_FIXTURE === 'true') console.log(`fixture store: http://127.0.0.1:${PORT}/s/wig-fixture`);
});
