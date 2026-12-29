// Run: node dev/serve.mjs   then open http://localhost:3000
// Serves web/index.html with the mock added at request time. The file itself is never changed.
import http from 'node:http';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), blobs = root + 'dev/.uploads/', port = process.env.PORT || 3000;
await mkdir(blobs, { recursive: true });
http.createServer(async (q, s) => {
  const path = new URL(q.url, 'http://x').pathname, id = path.match(/^\/_blob\/([a-f0-9]{32})$/)?.[1];
  const send = (code, type, body) => { s.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); s.end(body) };
  try {
    if (path === '/') {
      const html = await readFile(root + 'web/index.html', 'utf8');
      return send(200, 'text/html; charset=utf-8', html.replace('</head>', () => '<script src="/mock-claude.js"></script></head>'));
    }
    if (path === '/mock-claude.js') return send(200, 'text/javascript', await readFile(root + 'dev/mock-claude.js'));
    if (path === '/_blob' && q.method === 'POST') {
      const parts = []; for await (const c of q) parts.push(c);
      const name = randomBytes(16).toString('hex'); await writeFile(blobs + name, Buffer.concat(parts));
      return send(200, 'application/json', JSON.stringify({ id: name, url: '/_blob/' + name }));
    }
    if (id && q.method === 'DELETE') { await rm(blobs + id, { force: true }); return send(204, 'text/plain') }
    if (id) return send(200, 'image/jpeg', await readFile(blobs + id));
    send(404, 'text/plain', 'Not found');
  } catch { send(404, 'text/plain', 'Not found') }
}).listen(port, '127.0.0.1', () => console.log(`Get It Together: http://localhost:${port}`));
