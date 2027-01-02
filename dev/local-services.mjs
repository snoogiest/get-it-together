// The database on your own computer, for `npm run dev`, `npm run preview` and `npm run check`. It runs the real rules from
// supabase/migrations/, and is never part of the built app in dist/. Data is kept in dev/.data/: remove that folder to start over.
// ?u=ana picks who you are. ?space=name (used by the check) is a separate database in memory with its own clock.
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openDb, runAs } from '../supabase/local.mjs';

const TABLES = { challenges: 'created, id', members: 'joined, mid', requests: 'at, mid', entries: 'at, id', trials: 'at', votes: 'at, mid', messages: 'at, id', mutes: 'cid', accounts: 'id', prefs: 'id' };
const here = fileURLToPath(new URL('.', import.meta.url)), spaces = {};
const uidOf = u => createHash('sha256').update(u).digest('hex').replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*/, '$1-$2-4$3-8$4-$5');
async function open(space) {
  if (!space) mkdirSync(here + '.data', { recursive: true });
  const db = await openDb(space ? { clock: true } : { path: here + '.data/db' });
  await db.exec('create table if not exists dev.pictures (path text primary key, body bytea); create table if not exists dev.logins (email text primary key, uid uuid, way text)');
  return db;
}

async function services(q, s, next) {
  const url = new URL(q.url, 'http://x'), what = url.pathname.match(/^\/_local\/(\w+)$/)?.[1];
  if (!what) return next();
  const send = (code, body, type = 'application/json') => { s.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); s.end(body) };
  const reply = v => send(200, JSON.stringify(v ?? null));
  const { u = 'mike', space = '', path = '', as = '' } = Object.fromEntries(url.searchParams), uid = /^[0-9a-f-]{36}$/.test(as) ? as : uidOf(u);
  const refuse = (code, message = code) => send(422, JSON.stringify({ code, message }));
  try {
    const parts = []; for await (const c of q) parts.push(c);
    const body = Buffer.concat(parts), db = await (spaces[space] ??= open(space));
    if (what === 'clock') { await db.query(`select set_config('dev.clock', $1, false)`, [JSON.parse(body)]); return reply() }
    // For trying out notifications: pretend the push function has made its key.
    if (what === 'pushkey') { await db.query('update private.push_setup set pub = $1', [JSON.parse(body)]); return reply() }
    if (what === 'user') { await db.query('insert into auth.users (id, is_anonymous) values ($1, true) on conflict do nothing', [uid]); return reply(uid) }
    // Pretend sign-in, answering with the same error codes as Supabase.
    if (what === 'who') { const [w] = (await db.query('select u.is_anonymous guest, l.email, l.way from auth.users u left join dev.logins l on l.uid = u.id where u.id = $1', [uid])).rows; return reply(w && { guest: w.guest, email: w.email || '', way: w.way || '' }) }
    if (what === 'code' || what === 'account') {
      const { way = 'email', adding, email, code } = JSON.parse(body), [login] = (await db.query('select uid from dev.logins where email = $1', [email])).rows;
      if (way === 'email' && adding && login) return refuse('email_exists');
      if (way === 'email' && !adding && !login) return refuse('otp_disabled');
      if (what === 'code') return reply();
      if (way === 'email' && code !== '123456') return refuse('otp_expired');
      if (!adding && login) return reply(login.uid);
      if (adding && login) return refuse('identity_already_exists');
      const id = adding ? uid : randomUUID();
      await db.query('insert into auth.users (id, is_anonymous) values ($1, false) on conflict (id) do update set is_anonymous = false', [id]);
      await db.query('insert into dev.logins values ($1, $2, $3)', [email, id, way]); return reply(id);
    }
    if (what === 'load') {
      const out = {};
      for (const [t, by] of Object.entries(TABLES)) out[t] = (await runAs(db, uid, `select to_jsonb(x) r from public.${t} x order by ${by}`)).map(x => x.r);
      return reply(out);
    }
    if (what === 'call') {
      const { fn, args } = JSON.parse(body), keys = Object.keys(args);
      if (![fn, ...keys].every(n => /^[a-z0-9_]+$/.test(n))) return send(400, '{}');
      const rows = await runAs(db, uid, `select * from public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`)})`, Object.values(args));
      return reply(rows.length === 1 && fn in rows[0] ? rows[0][fn] : rows);
    }
    if (what === 'picture') {
      if (q.method === 'POST') {
        await runAs(db, uid, `insert into storage.objects values ('pics', $1)`, [path]);
        await db.query('insert into dev.pictures values ($1, $2)', [path, body]); return reply();
      }
      if (q.method === 'DELETE') { await runAs(db, uid, 'delete from storage.objects where name = $1', [path]); return reply() }
      const seen = await runAs(db, uid, 'select 1 from storage.objects where name = $1', [path]);
      if (!seen.length) return send(404, '{}');
      return send(200, Buffer.from((await db.query('select body from dev.pictures where path = $1', [path])).rows[0].body), 'image/jpeg');
    }
    send(404, '{}');
  } catch (e) { send(400, JSON.stringify({ code: e.code, message: e.message })) }
}

export default () => ({ name: 'local-services', configureServer(v) { v.middlewares.use(services) }, configurePreviewServer(v) { v.middlewares.use(services) } });
