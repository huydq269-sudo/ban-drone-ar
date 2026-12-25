import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { dirname, extname, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = await realpath(dirname(fileURLToPath(import.meta.url)));
const port = Number(process.env.PORT || 5178);
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm',
};

function withinRoot(path) {
  const rel = relative(root, path);
  return !isAbsolute(rel) && rel !== '..' && !rel.startsWith('../') && !rel.startsWith('..\\');
}

function error(res, code, message) {
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(message);
}

const server = createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) return error(res, 405, 'Method not allowed');
  let pathname;
  try { pathname = decodeURIComponent(req.url.split('?')[0]); }
  catch { return error(res, 400, 'Bad request'); }
  if (!pathname.startsWith('/') || pathname.includes('\\') || pathname.includes('\0') || pathname.split('/').includes('..')) {
    return error(res, 403, 'Forbidden');
  }
  const candidate = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!withinRoot(candidate)) return error(res, 403, 'Forbidden');
  try {
    const path = await realpath(candidate);
    if (!withinRoot(path)) return error(res, 403, 'Forbidden');
    const info = await stat(path);
    if (!info.isFile()) return error(res, 404, 'Not found');
    res.writeHead(200, {
      'Content-Type': MIME[extname(path).toLowerCase()] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') res.end();
    else createReadStream(path).on('error', () => res.destroy()).pipe(res);
  } catch {
    error(res, 404, 'Not found');
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Biệt Đội Săn Rồng: http://127.0.0.1:${server.address().port}`));
