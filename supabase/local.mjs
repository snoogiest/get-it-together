// The real database rules, running inside Node. Used by `npm run dev`, `npm run check` and `npm run test:db`.
import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
const dir = new URL('./migrations/', import.meta.url);

// clock: lets a test decide what time the database thinks it is.
export async function openDb({ path, clock } = {}) {
  const db = new PGlite(path);
  if ((await db.query(`select to_regclass('public.challenges') is not null as ready`)).rows[0].ready) return db;
  // Just enough of what Supabase provides.
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage; create schema dev;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function dev.now() returns timestamptz language sql stable as $$ select coalesce(nullif(current_setting('dev.clock', true), '')::timestamptz, pg_catalog.now()) $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text); alter table storage.objects enable row level security;
    grant usage on schema public, auth, storage, dev to anon, authenticated; grant select, insert, delete on storage.objects to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;
    create publication supabase_realtime;`);
  for (const f of (await readdir(dir)).sort()) {
    const sql = await readFile(new URL(f, dir), 'utf8');
    try { await db.exec(clock ? sql.replaceAll(/\bnow\(\)/g, 'dev.now()') : sql) }
    catch (e) { throw new Error(`${f} line ${sql.slice(0, Number(e.position) || 0).split('\n').length}: ${e.message}\n${e.where || ''}`) }
  }
  return db;
}

// Runs something as one person, or as nobody when uid is empty, with only the rights they would have on the real server.
export const runAs = (db, uid, sql, args = []) => db.transaction(async t => {
  await t.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid || '']);
  await t.exec(`set local role ${uid ? 'authenticated' : 'anon'}`);
  return (await t.query(sql, args)).rows;
});
