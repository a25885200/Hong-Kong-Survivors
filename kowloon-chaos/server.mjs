/* Kowloon Chaos — zero-dependency static dev server */
import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = process.cwd();
const PORT = process.env.PORT || 8765;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/') u = '/index.html';
  const f = join(ROOT, u);
  if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  let st;
  try { st = statSync(f); } catch { res.writeHead(404, { 'content-type': 'text/plain' }).end('404'); return; }
  res.writeHead(200, {
    'content-type': MIME[extname(f)] || 'application/octet-stream',
    'content-length': st.size,
    'cache-control': 'no-cache',
  });
  createReadStream(f).pipe(res);
}).listen(PORT, () => console.log(`九龍大亂鬥 Kowloon Chaos → http://127.0.0.1:${PORT}`));