/**
 * Serve the local fixture store: /assets/* comes from the built runtime (so the
 * real wig-master.css and client bundle are the ones under test), everything
 * else comes from /tmp/preview. No Supabase, no production data.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const PREVIEW = '/tmp/preview';
const RUNTIME = '/w/hosts/2/u/6ad9caeab7eab17991ca8669/workspace/wig-port/runtime/dist';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.json': 'application/json',
};

createServer(async (req, res) => {
  const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const rel = path === '/' ? 'home.html' : path.replace(/^\//, '');
  for (const root of [normalize(join(RUNTIME, rel)), normalize(join(PREVIEW, rel))]) {
    try {
      const body = await readFile(root);
      res.writeHead(200, { 'content-type': TYPES[extname(root)] ?? 'application/octet-stream' });
      res.end(body);
      return;
    } catch { /* try the next root */ }
  }
  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('not found');
}).listen(4321, () => console.log('fixture on http://127.0.0.1:4321'));
