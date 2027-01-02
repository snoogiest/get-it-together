// Sends notifications. The database calls this when something is waiting in private.outbox (see the notifications migration).
// It must be put live with "verify JWT" off: instead, each call carries a key that only the database has.
import { encrypt, fit, newKey, signer } from './webpush.js';
declare const Deno: any, EdgeRuntime: any;

const SITE = 'https://snoogiest.github.io/get-it-together/', URL_ = Deno.env.get('SUPABASE_URL');
const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'), secret = keys.default || Object.values(keys)[0] || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
async function db(fn: string, args: unknown) {
  const auth: Record<string, string> = secret.startsWith('sb_') ? {} : { authorization: 'Bearer ' + secret };
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: secret, 'content-type': 'application/json', ...auth }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

async function run(key: string, first: any) {
  for (let got = first, round = 0; got.items.length && round < 20; round++, got = await db('push_take', { key })) {
    const sign = await signer(got.vapid, SITE), done: number[] = [], dead: string[] = [], lines: Record<string, any[]> = {};
    for (const i of got.items) { i.left = i.devices.length; for (const d of i.devices) (lines[d.endpoint] ??= []).push([i, d]) }
    // Devices at the same time; messages to one device in order.
    await Promise.all(Object.values(lines).map(async line => {
      for (const [i, d] of line) {
        let status = 0;
        try {
          const body = await encrypt(JSON.stringify({ title: fit(i.title, 400), body: fit(i.body, 2800), hash: i.hash, kind: i.kind, tag: i.kind + '-' + i.ids.at(-1) }), d);
          const r = await fetch(d.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(15000), body, headers: { authorization: await sign(d.endpoint), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '43200', urgency: 'high' } });
          status = r.status; if (!r.ok) console.error('push refused', new URL(d.endpoint).host, status, (await r.text()).slice(0, 200));
        } catch (e) { console.error('push failed', new URL(d.endpoint).host, String(e)) }
        if (status === 404 || status === 410) dead.push(d.endpoint);          // notifications were switched off there
        // Worth another try only if no device got it and the push service was the problem.
        if (status && status < 500 && status !== 429) i.ok = true;
        if (!--i.left && i.ok) done.push(...i.ids);
      }
    }));
    await db('push_done', { key, done, dead });
  }
}

Deno.serve(async (q: Request) => {
  const key = q.headers.get('x-push-key'); if (q.method !== 'POST' || !key) return new Response('Not allowed', { status: 401 });
  try {
    const first = await db('push_take', { key });
    if (!first.vapid) { await db('push_start', { key, ...(await newKey()) }); first.vapid = (await db('push_take', { key })).vapid }
    EdgeRuntime.waitUntil(run(key, first).catch(e => console.error(e)));
    return Response.json({ sending: first.items.length });
  } catch (e) { console.error(String(e)); return new Response('Not sent', { status: 500 }) }
});
