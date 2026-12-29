// The real database rules, running inside Node. Used by `npm run dev`, `npm run check` and `npm run test:db`.
import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
const dir = new URL('./migrations/', import.meta.url);

// clock: lets a test decide what time the database thinks it is.
export async function openDb({ path, clock } = {}) {
  const db = new PGlite(path);
  const has = async t => (await db.query('select to_regclass($1) is not null as yes', [t])).rows[0].yes;
  // Just enough of what Supabase provides.
  if (!await has('auth.users')) await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage; create schema dev;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function dev.now() returns timestamptz language sql stable as $$ select coalesce(nullif(current_setting('dev.clock', true), '')::timestamptz, pg_catalog.now()) $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text); alter table storage.objects enable row level security;
    grant usage on schema public, auth, storage, dev to anon, authenticated; grant select, insert, delete on storage.objects to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;
    create publication supabase_realtime;`);
  await db.exec('alter table auth.users add column if not exists is_anonymous boolean not null default false');
  // Remember which files have run, so local data gets new ones too.
  if (!await has('dev.done')) { const old = await has('public.challenges'); await db.exec('create table dev.done (file text primary key)'); if (old) await db.exec(`insert into dev.done values ('20261229104214_start.sql')`) }
  const done = (await db.query('select file from dev.done')).rows.map(r => r.file.slice(15));
  for (const f of (await readdir(dir)).sort()) {
    if (done.includes(f.slice(15))) continue;  // by name: the number changes when a file goes live
    const sql = await readFile(new URL(f, dir), 'utf8');
    try { await db.exec(clock ? sql.replaceAll(/\bnow\(\)/g, 'dev.now()') : sql) }
    catch (e) { throw new Error(`${f} line ${sql.slice(0, Number(e.position) || 0).split('\n').length}: ${e.message}\n${e.where || ''}`) }
    await db.query('insert into dev.done values ($1)', [f]);
  }
  return db;
}

// Runs something as one person, or as nobody when uid is empty, with only the rights they would have on the real server.
export const runAs = (db, uid, sql, args = []) => db.transaction(async t => {
  await t.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid || '']);
  await t.exec(`set local role ${uid ? 'authenticated' : 'anon'}`);
  return (await t.query(sql, args)).rows;
});
