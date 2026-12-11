/**
 * Local verification harness: run the built Pages worker (dist/_worker.js)
 * exactly as Pages would, with ASSETS reading dist/. No Cloudflare account
 * needed, so a fix can be proven before it is deployed.
 *
 *   node scripts/serve-local.mjs 8788
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const PORT = Number(process.argv[2] ?? 8788);
const ROOT = new URL('../dist/', import.meta.url).pathname;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const ASSETS = {
  async fetch(req) {
    const path = normalize(new URL(req.url).pathname).replace(/^\/+/, '');
    const file = join(ROOT, path || 'index.html');
    if (!file.startsWith(ROOT)) return new Response('nope', { status: 403 });
    try {
      const body = await readFile(file);
      return new Response(body, {
        headers: { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' },
      });
    } catch {
      return new Response('not found', { status: 404 });
    }
  },
};

const { default: worker } = await import(join(ROOT, '_worker.js'));

createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const request = new Request(`http://127.0.0.1:${PORT}${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
  });
  const out = await worker.fetch(request, { ASSETS }, { waitUntil() {}, passThroughOnException() {} });
  res.statusCode = out.status;
  out.headers.forEach((v, k) => {
    if (k !== 'content-encoding' && k !== 'transfer-encoding') res.setHeader(k, v);
  });
  res.end(Buffer.from(await out.arrayBuffer()));
}).listen(PORT, () => console.log(`local runtime on http://127.0.0.1:${PORT}`));
