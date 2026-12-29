// Until the real backend exists, this gives the app its storage and pictures on your computer,
// both in `npm run dev` and `npm run preview`. It is never part of the built app in dist/.
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url)), blobs = here + '.uploads/';
const TAG = '<script src="/mock-claude.js"></script>';

async function services(q, s, next) {
  const path = new URL(q.url, 'http://x').pathname, id = path.match(/^\/_blob\/([a-f0-9]{32})$/)?.[1];
  const send = (code, type, body) => { s.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); s.end(body) };
  try {
    if (path === '/mock-claude.js') return send(200, 'text/javascript', await readFile(here + 'mock-claude.js'));
    if (path === '/_blob' && q.method === 'POST') {
      const parts = []; for await (const c of q) parts.push(c);
      const name = randomBytes(16).toString('hex'); await mkdir(blobs, { recursive: true }); await writeFile(blobs + name, Buffer.concat(parts));
      return send(200, 'application/json', JSON.stringify({ id: name, url: '/_blob/' + name }));
    }
    if (id && q.method === 'DELETE') { await rm(blobs + id, { force: true }); return send(204, 'text/plain') }
    if (id) return send(200, 'image/jpeg', await readFile(blobs + id));
  } catch { return send(404, 'text/plain', 'Not found') }
  next();
}

export default () => ({
  name: 'local-services',
  configureServer(server) { server.middlewares.use(services) },
  configurePreviewServer(server) {
    server.middlewares.use(services);
    server.middlewares.use(async (q, s, next) => {
      if (new URL(q.url, 'http://x').pathname !== '/') return next();
      const html = await readFile(here + '../dist/index.html', 'utf8');
      s.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); s.end(html.replace('</head>', () => TAG + '</head>'));
    });
  },
  transformIndexHtml: { order: 'pre', handler: (html, ctx) => ctx.server ? html.replace('</head>', () => TAG + '</head>') : html },
});
