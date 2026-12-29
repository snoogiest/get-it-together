// Tests the database rules on a throwaway copy inside this process. Nothing to install or connect.   Run: npm run test:db
import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
const dir = new URL('./migrations/', import.meta.url), db = new PGlite();
// Just enough of what Supabase provides.
await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (bucket_id text, name text); alter table storage.objects enable row level security;
  grant usage on schema public, auth, storage to anon, authenticated; grant select, insert, delete on storage.objects to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;
  create publication supabase_realtime;`);
for (const f of (await readdir(dir)).sort()) {
  const sql = await readFile(new URL(f, dir), 'utf8');
  try { await db.exec(sql) } catch (e) { const at = Number(e.position) || 0; console.log(`FAIL ${f} line ${sql.slice(0, at).split('\n').length}: ${e.message}\n${e.where || ''}`); process.exit(1) }
}

process.on('uncaughtException', e => { console.log('FAIL stopped: ' + e.message + '\n' + (e.where || '') + '\n' + (e.stack || '').split('\n').filter(l => l.includes('test.mjs')).join('\n')); process.exit(1) });
const id = {}; let n = 0, bad = 0;
for (const p of ['mike', 'ana', 'leo', 'sam', 'out', 'kim', 'guess']) { id[p] = `00000000-0000-4000-8000-0000000000${String(++n).padStart(2, '0')}`; await db.query('insert into auth.users values ($1)', [id[p]]) }
const as = (who, sql, args = []) => db.transaction(async t => { await t.query(`select set_config('request.jwt.claim.sub', $1, true)`, [id[who] ?? '']); await t.exec(`set local role ${who ? 'authenticated' : 'anon'}`); return (await t.query(sql, args)).rows });
const admin = async (sql, args = []) => (await db.query(sql, args)).rows;
const call = async (who, fn, ...a) => (await as(who, `select * from public.${fn}(${a.map((_, i) => '$' + (i + 1))})`, a))[0]?.[fn];
const ok = (what, good, got) => { console.log(`${good ? 'ok  ' : 'FAIL'} ${what}${good ? '' : `  got: ${JSON.stringify(got)}`}`); if (!good) bad++ };
const is = (what, got, want) => ok(what, JSON.stringify(got) === JSON.stringify(want), got);
const no = async (what, p, why) => { try { ok(what, false, await p()) } catch (e) { ok(what, why.test(e.message), e.message) } };
const count = async (who, t) => Number((await as(who, `select count(*) n from public.${t}`))[0].n);
const day = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const opts = o => JSON.stringify({ title: 'Side money race', kind: 'money', start: day(-10), end: day(300), goal: 2000, rules: ['Be honest'], milestones: [{ at: 500, label: 'Half' }], sched: { t: 'any', d: 0 }, ...o });

// Joining
const c = await call('mike', 'create_challenge', opts(), 'Mike', 'America/New_York');
const code = (await as('mike', 'select code from public.challenges'))[0].code;
ok('a code has 6 characters', /^[A-HJKMNP-Z2-9]{6}$/.test(code), code);
is('wrong code finds nothing', await as('ana', `select * from public.find_challenge('NOPE22')`), []);
is('asking to join waits for approval', await call('ana', 'ask_to_join', ` ${code.toLowerCase()} `, 'Ana'), 'waiting');
is('waiting people see nothing', [await count('ana', 'challenges'), await count('ana', 'members')], [0, 0]);
is('the person running it sees the request', await count('mike', 'requests'), 1);
is('outsiders do not see the request', await count('out', 'requests'), 0);
await no('nobody can approve themselves', () => call('ana', 'answer_request', c, id.ana, true), /Only the person running/);
await call('mike', 'answer_request', c, id.ana, true);
is('approved people can read it', await count('ana', 'challenges'), 1);
for (const [p, name] of [['leo', 'Leo'], ['sam', 'Sam']]) { await call(p, 'ask_to_join', code, name); await call('mike', 'answer_request', c, id[p], true) }
await no('a name already used is refused', () => call('out', 'ask_to_join', code, 'aNA'), /already uses/);
await call('out', 'ask_to_join', code, 'Stranger'); await call('mike', 'answer_request', c, id.out, false);
is('declined people stay out', [await count('out', 'challenges'), await count('out', 'requests')], [0, 0]);
await db.exec(`insert into private.lookups select '${id.guess}' from generate_series(1, 19)`); await call('guess', 'ask_to_join', 'WRONG2', 'x');
await no('guessing codes is stopped after 20 tries', () => as('guess', `select * from public.find_challenge('WRONG3')`), /Too many/);

// Updates
const e1 = await call('leo', 'post_entry', c, 130, 'Resale'), e2 = await call('ana', 'post_entry', c, 710, 'Design'), e3 = await call('mike', 'post_entry', c, 320, 'Freelance');
await no('outsiders cannot post', () => call('out', 'post_entry', c, 5), /not in this/);
await no('zero is refused', () => call('leo', 'post_entry', c, 0), /above zero/);
await no('a date in the future is refused', () => as('leo', 'select public.post_entry($1, 5, $2, $2, $3)', [c, 'x', day(3)]), /between the start/);
await no('someone else’s update cannot be edited', () => call('ana', 'edit_entry', e1, 1), /only change your own/);
await no('someone else’s picture cannot be attached', () => as('leo', `select public.post_entry($1, 5, 'x', '', null, $2)`, [c, id.ana + '/abcdefgh1']), /picture/);
for (const t of ['entries', 'votes', 'members', 'challenges', 'messages', 'trials', 'accounts', 'requests']) {
  await no(`tables cannot be changed directly: ${t}`, () => as('mike', `delete from public.${t}`), /permission denied/); }
await no('times cannot be set by hand', () => as('mike', `insert into public.entries (cid, mid, amount, date, at) values ('${c}', '${id.mike}', 5, now(), '2020-01-01')`), /permission denied/);
is('outsiders read nothing', await Promise.all(['challenges', 'members', 'entries', 'messages', 'votes', 'trials'].map(t => count('out', t))), [0, 0, 0, 0, 0, 0]);
await no('no session at all reads nothing', () => as('', 'select * from public.challenges'), /permission denied/);
await no('no session at all cannot call anything', () => as('', `select * from public.find_challenge('${code}')`), /permission denied/);
await no('inner functions are closed', () => as('ana', `select private.depart('${c}', '${id.leo}', 'banned')`), /permission denied/);

// Trials
await no('nobody objects to their own update', () => call('leo', 'object_to', e1, 'x'), /your own/);
await call('ana', 'object_to', e1, 'That was before the start date.');
is('poster starts on Allow, objector on Object', (await as('mike', 'select mid, side from public.votes order by side')).map(v => [v.mid === id.leo ? 'leo' : 'ana', v.side]), [['leo', 'allow'], ['ana', 'object']]);
await no('only one trial for each update', () => call('sam', 'object_to', e1, 'x'), /already been/);
await no('no edits once in trial', () => call('leo', 'edit_entry', e1, 1), /trial/);
await no('no deleting once in trial', () => call('leo', 'delete_entry', e1), /trial/);
await call('kim', 'ask_to_join', code, 'Kim'); await call('mike', 'answer_request', c, id.kim, true);
is('late joiners can read the trial', await count('kim', 'trials'), 1);
await no('late joiners cannot vote', () => call('kim', 'choose_side', e1, 'allow'), /after this trial/);
await no('writing needs a side', () => call('mike', 'send_message', c, 'hm', e1), /Choose a side/);
await call('mike', 'choose_side', e1, 'allow'); await call('mike', 'choose_side', e1, 'object'); await call('mike', 'send_message', c, 'I agree', e1);
is('one vote each, and it can switch', (await as('ana', `select side from public.votes where mid = '${id.mike}'`)), [{ side: 'object' }]);
await call('mike', 'finalize', e1); await no('no switching after finalizing', () => call('mike', 'choose_side', e1, 'allow'), /already finalized/); await no('no writing after finalizing', () => call('mike', 'send_message', c, 'more', e1), /already finalized/);
const out = async e => (await admin('select private.voted_out($1) o', [e]))[0].o, done = async e => (await admin('select private.trial_done($1) d', [e]))[0].d;
await call('ana', 'finalize', e1); await call('leo', 'finalize', e1);
is('it stays open while someone is undecided', [await done(e1), await out(e1)], [false, false]);
await call('sam', 'leave_challenge', c);
is('it stops waiting for someone who leaves, then closes', [await done(e1), await out(e1)], [true, true]);
await call('ana', 'object_to', e3, 'Prove it'); await admin(`update public.trials set due = now() where eid = $1`, [e3]);
is('at the deadline a tie keeps the update', [await done(e3), await out(e3)], [true, false]);
await no('no voting after the deadline', () => call('leo', 'choose_side', e3, 'object'), /closed/);
const due = async (sched, at, tz = 'America/New_York') => (await admin(`select private.trial_due('2026-01-01', $1, $2, $3) d`, [JSON.stringify(sched), tz, at]))[0].d.toISOString();
is('late on the day before an update day, it still gets 24 hours', await due({ t: 'week', d: 2 }, '2026-12-28T23:50:00-05:00'), '2026-12-30T04:50:00.000Z');
is('otherwise it closes as the next update day begins', await due({ t: 'week', d: 2 }, '2026-12-29T09:27:00-05:00'), '2027-01-05T05:00:00.000Z');
is('with no schedule it lasts 7 days', await due({ t: 'any', d: 0 }, '2026-12-29T09:27:00-05:00'), '2027-01-05T14:27:00.000Z');
is('day 31 means the last day of the month', await due({ t: 'month', d: 31 }, '2027-02-10T12:00:00-05:00'), '2027-02-28T05:00:00.000Z');
is('every 10 days counts from the start', await due({ t: 'days', d: 10 }, '2026-01-02T12:00:00-05:00'), '2026-01-11T05:00:00.000Z');
is('deadlines follow the challenge’s time zone', await due({ t: 'week', d: 2 }, '2026-12-29T09:27:00-05:00', 'Asia/Tokyo'), '2027-01-04T15:00:00.000Z');

// Chat
const msg = await call('ana', 'send_message', c, 'Hello'); await call('leo', 'delete_message', msg);
is('only the writer can delete a message', (await as('mike', 'select 1 from public.messages where eid is null')).length, 1);
await call('ana', 'delete_message', msg); is('and they can', (await as('mike', 'select 1 from public.messages where eid is null')).length, 0);
await no('outsiders cannot chat', () => call('out', 'send_message', c, 'hi'), /not in this/);

// Removing people
await no('members cannot kick', () => call('ana', 'remove_member', c, id.leo, false), /Only the person running/);
await no('members cannot edit the challenge', () => call('ana', 'edit_challenge', c, opts({ title: 'Mine' })), /Only the person running/);
await call('mike', 'remove_member', c, id.leo, true);
is('banned people read nothing but their own record', [await count('leo', 'challenges'), await count('leo', 'entries'), await count('leo', 'members'), await count('leo', 'messages')], [0, 0, 1, 0]);
is('banned people cannot ask again', await call('leo', 'ask_to_join', code, 'Leo'), 'banned');
is('their place is remembered, without the voted-out update', (await admin('select left_pos from public.members where mid = $1', [id.leo]))[0].left_pos, 3);
await no('nobody objects to someone who is gone', async () => { const e = (await admin('insert into public.entries (cid, mid, amount, date) values ($1, $2, 5, now()) returning id', [c, id.leo]))[0].id; await call('ana', 'object_to', e, 'x') }, /no longer in/);
await call('mike', 'unban', c, id.leo); is('after an unban they can ask', await call('leo', 'ask_to_join', code, 'Leo'), 'waiting');
await call('mike', 'answer_request', c, id.leo, true); is('and their updates count again', (await as('leo', `select sum(amount) s from public.entries where mid = '${id.leo}'`))[0].s, '135');

// Pictures
await as('ana', `insert into storage.objects values ('pics', $1)`, [id.ana + '/profile-pic']);
await no('nobody can add to someone else’s folder', () => as('leo', `insert into storage.objects values ('pics', $1)`, [id.ana + '/x']), /row-level security/);
const pics = async p => (await as(p, 'select 1 from storage.objects')).length; is('pictures are for people in the same challenge', [await pics('ana'), await pics('mike'), await pics('out')], [1, 1, 0]);

// Accounts
await call('ana', 'save_account', 'Anna', id.ana + '/profile-pic'); is('a new account shows its name', (await as('mike', 'select name from public.accounts')), [{ name: 'Anna' }]); is('outsiders do not see it', await count('out', 'accounts'), 0);
await call('ana', 'save_look', 'dark'); is('settings are private', [await count('ana', 'prefs'), await count('mike', 'prefs')], [1, 0]);
await call('mike', 'leave_challenge', c); await no('whoever leaves stops running it', () => call('mike', 'edit_challenge', c, opts()), /Only the person/);
await call('ana', 'edit_challenge', c, opts({ title: 'Now mine' })); is('it passes to whoever has been in longest', (await as('leo', 'select title from public.challenges'))[0].title, 'Now mine');
const alone = await call('ana', 'create_challenge', opts({ solo: true, kind: 'check' }), 'Ana', 'Europe/Paris');
await call('ana', 'post_entry', alone, 1); await no('one check-in a day', () => call('ana', 'post_entry', alone, 1), /already checked in/);
is('solo challenges cannot be found by code', await as('leo', 'select * from public.find_challenge($1)', [(await admin('select code from public.challenges where id = $1', [alone]))[0].code]), []);
await call('ana', 'delete_account');
is('a deleted account leaves "Deleted user" and the scores', await as('leo', `select m.name, m.deleted, e.amount from public.members m join public.entries e using (cid, mid) where m.mid = '${id.ana}'`), [{ name: 'Deleted user', deleted: true, amount: '710' }]);
is('and nothing else', [await admin('select 1 from auth.users where id = $1', [id.ana]), await admin('select 1 from public.accounts'), await admin('select 1 from public.prefs'), await admin('select 1 from public.challenges where id = $1', [alone])], [[], [], [], []]);
console.log(bad ? `\n${bad} FAILED` : '\nAll rules hold.'); process.exit(bad ? 1 : 0);
