// Tests the database rules on a throwaway copy inside this process. Nothing to install or connect.   Run: npm run test:db
import { openDb, runAs } from './local.mjs';
process.on('uncaughtException', e => { console.log('FAIL stopped: ' + e.message + '\n' + (e.where || '') + '\n' + (e.stack || '').split('\n').filter(l => l.includes('test.mjs')).join('\n')); process.exit(1) });
const db = await openDb(), id = {}; let n = 0, bad = 0;
for (const p of ['mike', 'ana', 'leo', 'sam', 'out', 'kim', 'guess']) { id[p] = `00000000-0000-4000-8000-0000000000${String(++n).padStart(2, '0')}`; await db.query('insert into auth.users values ($1)', [id[p]]) }
const as = (who, sql, args) => runAs(db, id[who], sql, args);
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
is('someone waiting sees which challenge', (await as('ana', 'select title from public.requests'))[0].title, 'Side money race');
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
is('its picture files cannot be reached', await pics('leo'), 0);
is('a deleted account leaves "Deleted user" and the scores', await as('leo', `select m.name, m.deleted, e.amount from public.members m join public.entries e using (cid, mid) where m.mid = '${id.ana}'`), [{ name: 'Deleted user', deleted: true, amount: '710' }]);
is('and nothing else', [await admin('select 1 from auth.users where id = $1', [id.ana]), await admin('select 1 from public.accounts'), await admin('select 1 from public.prefs'), await admin('select 1 from public.challenges where id = $1', [alone])], [[], [], [], []]);

// Signing in on a device that has a guest's challenges
const mk = async (p, guest) => { id[p] = `00000000-0000-4000-8000-0000000000${String(++n).padStart(2, '0')}`; await db.query('insert into auth.users (id, is_anonymous) values ($1, $2)', [id[p], guest]) };
for (const [p, g] of [['host', false], ['acc', false], ['g1', true], ['g2', true], ['g3', true], ['thief', false]]) await mk(p, g);
const h1 = await call('host', 'create_challenge', opts(), 'Host', 'UTC'), h2 = await call('host', 'create_challenge', opts({ kind: 'check' }), 'Host', 'UTC'), h3 = await call('host', 'create_challenge', opts(), 'Host', 'UTC');
const codeFor = async c => (await admin('select code from public.challenges where id = $1', [c]))[0].code;
const enter = async (p, c, name) => { await call(p, 'ask_to_join', await codeFor(c), name); await call('host', 'answer_request', c, id[p], true) };
await enter('g1', h1, 'Gigi'); await enter('g1', h2, 'Gigi'); await enter('acc', h2, 'Ace'); await enter('acc', h3, 'Ace'); await call('host', 'remove_member', h3, id.acc, true); await enter('g1', h3, 'Sneaky');
const own = await call('g1', 'create_challenge', opts({ solo: true }), 'Gigi', 'UTC');
await as('g1', `insert into storage.objects values ('pics', $1)`, [id.g1 + '/proof-photo']); await call('g1', 'save_account', 'Gigi', id.g1 + '/proof-photo'); await call('g1', 'save_look', 'dark');
await as('g1', `select public.post_entry($1, 40, 'x', '', null, $2)`, [h1, id.g1 + '/proof-photo']); await call('g1', 'post_entry', h2, 1); await call('acc', 'post_entry', h2, 1);
const he = await call('host', 'post_entry', h2, 1); await call('acc', 'object_to', he, 'hm'); await call('g1', 'choose_side', he, 'allow'); await call('g1', 'send_message', h1, 'hey');
await no('signed-in people have nothing to move', () => call('acc', 'start_move'), /already signed in/);
await no('a made-up secret moves nothing', () => call('acc', 'finish_move', 'x'), /could not be moved/);
const stale = await call('g1', 'start_move'), secret = await call('g1', 'start_move');
await no('only the newest secret works', () => call('acc', 'finish_move', stale), /could not be moved/);
await no('a guest cannot take another guest’s challenges', () => call('g2', 'finish_move', secret), /Sign in first/);
await no('no session at all cannot move anything', () => as('', 'select public.finish_move($1)', [secret]), /permission denied/);
await call('acc', 'finish_move', secret);
is('the account has the guest’s challenges', [(await as('acc', 'select id from public.challenges')).map(c => c.id).sort()], [[h1, h2, own].sort()]);
is('with their updates, and one check-in a day', (await admin('select cid, count(*)::int n from public.entries where mid = $1 group by cid order by n', [id.acc])).map(r => r.n), [1, 1]);
is('and one vote in the trial', (await admin('select side from public.votes where eid = $1 and mid = $2', [he, id.acc])), [{ side: 'object' }]);
is('and their messages', (await admin(`select mid = $1 as mine from public.messages where text = 'hey'`, [id.acc])), [{ mine: true }]);
is('they still run what they made', (await admin('select private.lead($1) = $2 as yes', [own, id.acc]))[0].yes, true);
is('a ban is not undone', (await admin('select mid from public.members where cid = $1 and gone is null', [h3])).map(m => m.mid), [id.host]);
is('their name, picture and look come along', [(await as('acc', 'select name from public.accounts where id = auth.uid()'))[0]?.name, (await as('acc', 'select look from public.prefs'))[0]?.look], ['Gigi', 'dark']);
is('others still see their photo, outsiders do not', [await as('host', 'select 1 yes from storage.objects').then(r => r.length), await as('thief', 'select 1 yes from storage.objects').then(r => r.length)], [1, 0]);
is('the guest is gone', await admin('select 1 from auth.users where id = $1', [id.g1]), []);
await no('a secret works once', () => call('acc', 'finish_move', secret), /could not be moved/);
const late = await call('g3', 'start_move'); await admin(`update private.moves set at = now() - interval '61 minutes' where guest = $1`, [id.g3]);
await no('and only for an hour', () => call('acc', 'finish_move', late), /could not be moved/);
const kept = await call('g2', 'start_move'); await admin('update auth.users set is_anonymous = false where id = $1', [id.g2]);
await no('a guest who became an account cannot be taken', () => call('thief', 'finish_move', kept), /could not be moved/);
await call('acc', 'delete_account'); is('deleting the account hides pictures from its guest days', await as('host', 'select 1 from storage.objects'), []);
// Notifications, on a copy with its own clock
const N = await openDb({ clock: true }), q = async (sql, a = []) => (await N.query(sql, a)).rows, at = t => N.query(`select set_config('dev.clock', $1, false)`, [t]);
const P = { mia: 1, ben: 2, cal: 3, dee: 4, eve: 5 }, pid = p => `00000000-0000-4000-9000-00000000000${P[p]}`, k = 'B'.repeat(87), a22 = 'a'.repeat(22), end = (p, n = '') => `https://fcm.googleapis.com/fcm/send/${p}${n}`;
for (const p in P) await q('insert into auth.users values ($1)', [pid(p)]);
const nas = (p, fn, ...v) => runAs(N, p && pid(p), `select * from public.${fn}(${v.map((_, i) => '$' + (i + 1))})`, v).then(r => r[0]?.[fn]);
const pk = (await q('select key from private.push_setup'))[0].key;
// What would be sent now, as "person: words", and marks it as sent.
const sent = async () => { const r = (await q('select public.push_take($1) r', [pk]))[0].r; await q('select public.push_done($1, $2, $3)', [pk, r.items.flatMap(i => i.ids), []]); return r.items.map(i => `${i.devices[0].endpoint.split('/').pop()}: ${i.body}`).sort() };
const tickAt = async t => { await at(t); await q('select private.tick()'); return sent() };
await at('2027-03-01T15:00:00Z');  // Monday, 10 in the morning in New York
const o = { title: 'Race', kind: 'money', start: '2027-03-01', end: '2027-12-31', goal: 0, rules: [], milestones: [], sched: { t: 'week', d: 5 } };
const r1 = await nas('mia', 'create_challenge', JSON.stringify(o), 'Mia', 'America/New_York'), rc = (await q('select code from public.challenges'))[0].code;
await no('only real push services are accepted', () => nas('mia', 'save_device', 'https://fcm.googleapis.com.evil.com/x', k, a22, 'UTC'), /can't be used/);
await no('nor addresses inside the network', () => nas('mia', 'save_device', 'http://10.0.0.1/', k, a22, 'UTC'), /can't be used/);
for (const p of ['mia', 'ben', 'cal']) await nas(p, 'save_device', end(p), k, a22, 'America/New_York');
await nas('ben', 'ask_to_join', rc, 'Ben'); is('asking to join tells the person running it', await sent(), ['mia: Ben is asking to join.']);
await nas('ben', 'ask_to_join', rc, 'Benny'); is('asking again does not', await sent(), []);
await nas('mia', 'answer_request', r1, pid('ben'), true); is('being let in', await sent(), ["ben: You're in. Tap to see the challenge."]);
for (const [p, n] of [['cal', 'Cal'], ['dee', 'Dee']]) { await nas(p, 'ask_to_join', rc, n); await nas('mia', 'answer_request', r1, pid(p), true) } await sent();
const m1 = await nas('mia', 'send_message', r1, 'See you Friday?\nBring snacks'); is('chat arrives in full, for everyone else with a phone', await sent(), ['ben: Mia: See you Friday?\nBring snacks', 'cal: Mia: See you Friday?\nBring snacks']);
for (const t of ['one', 'two', 'three']) await nas('mia', 'send_message', r1, t); is('no limit: every message is its own', (await sent()).length, 6);
await nas('ben', 'mute_chat', r1, 8); await nas('cal', 'mute_chat', r1, null); await nas('mia', 'send_message', r1, 'shh'); is('muted people get nothing', await sent(), []);
is('only I see my mutes', (await runAs(N, pid('ben'), 'select mid from public.mutes')).map(m => m.mid), [pid('ben')]);
await no('outsiders cannot mute', () => nas('eve', 'mute_chat', r1, 1), /not in this/);
await at('2027-03-01T23:30:00Z'); await nas('mia', 'send_message', r1, 'later'); is('a timed mute ends, an endless one does not', await sent(), ['ben: Mia: later']);
await nas('cal', 'mute_chat', r1, 0); await nas('mia', 'send_message', r1, 'all'); is('unmuted', (await sent()).length, 2);
// Leaderboard
await nas('ben', 'post_entry', r1, 100, 'Resale'); await nas('mia', 'post_entry', r1, 50, 'x'); is('nobody passed', await sent(), []);
const big = await nas('cal', 'post_entry', r1, 320, 'Freelance'); is('the people passed are told', await sent(), ["ben: Cal passed you. You're number 2 now.", "mia: Cal passed you. You're number 3 now."]);
const sm = await nas('mia', 'post_entry', r1, 10, 'y'); await nas('mia', 'edit_entry', sm, 60, 'y'); is('also by an edit', await sent(), ["ben: Mia passed you. You're number 3 now."]);
// Trials
await nas('ben', 'object_to', big, 'Show me'); is('an objection tells the poster and the voters', await sent(), ['cal: Benny objected to your update: Freelance, $320.', 'mia: A trial needs your vote: Freelance, $320.']);
await nas('cal', 'save_notify', ['trial', 'chat'], 9); await nas('mia', 'send_message', r1, 'hm'); is('kinds can be switched off', await sent(), ['ben: Mia: hm']);
await no('unknown kinds are refused', () => nas('cal', 'save_notify', ['x'], 9), /check constraint/);
// Nights
await at('2027-03-02T03:30:00Z'); await nas('mia', 'send_message', r1, 'awake?'); await nas('mia', 'send_message', r1, 'oh well'); const gone = await nas('mia', 'send_message', r1, 'oops'); await nas('mia', 'delete_message', gone);
is('nothing at night', await tickAt('2027-03-02T12:59:00Z'), []); is('and together in the morning, without deleted ones', await tickAt('2027-03-02T13:00:00Z'), ['ben: 2 new messages\nMia: awake?\nMia: oh well']);
// Reminders: due on Friday. Mia and Ben posted this round; Cal did too, at 9 in the morning; Dee has no phone
is('posted already: no reminder', await tickAt('2027-03-05T23:05:00Z'), []);
is('next week, Cal in the morning', await tickAt('2027-03-12T14:01:00Z'), ['cal: Your update is due today.']); is('once', await tickAt('2027-03-12T14:02:00Z'), []);
await at('2027-03-12T15:00:00Z'); await nas('ben', 'post_entry', r1, 5, 'z'); await sent();
is('the others in the evening, unless they posted', await tickAt('2027-03-12T23:00:00Z'), ['mia: Your update is due today.']); is('not on other days', await tickAt('2027-03-13T23:00:00Z'), []);
const r2 = await nas('mia', 'create_challenge', JSON.stringify({ ...o, title: 'Solo', solo: true, start: '2027-03-13', sched: { t: 'any', d: 0 } }), 'Mia', 'America/New_York');
is('no schedule: quiet for 3 days first', await tickAt('2027-03-15T22:30:00Z'), []); is('then a nudge', await tickAt('2027-03-16T23:00:00Z'), ["mia: You haven't posted in 3 days."]);
is('a week between nudges', [await tickAt('2027-03-18T23:00:00Z'), await tickAt('2027-03-23T22:00:00Z')], [[], ["mia: You haven't posted in 9 days."]]);
is('finished challenges are quiet', await tickAt('2028-01-07T23:00:00Z'), []);
// Delivery
await at('2027-04-01T15:00:00Z'); await nas('mia', 'send_message', r1, 'try'); const take = async () => (await q('select public.push_take($1) r', [pk]))[0].r.items.length;
is('not handed out twice at once, then tried again, 3 times at most', [await take(), await take(), await at('2027-04-01T15:03:00Z').then(take), await at('2027-04-01T15:06:00Z').then(take), await at('2027-04-01T15:09:00Z').then(take)], [1, 0, 1, 1, 0]);
await no('a wrong key gets nothing', () => q(`select public.push_take('x')`), /Not allowed/);
for (const f of [`public.push_take('${pk}')`, `public.push_done('${pk}', '{}', '{}')`, `public.push_start('${pk}', 'x', '{}')`, 'private.tick()', 'private.wake()', `private.tell('${pid('mia')}', 'due', '${r1}')`]) await no('people cannot call ' + f.split('(')[0], () => runAs(N, pid('mia'), 'select ' + f), /permission denied/);
for (const t of ['devices', 'outbox', 'push_setup', 'reminded']) await no('nor read ' + t, () => runAs(N, pid('mia'), 'select * from private.' + t), /permission denied/);
await nas('eve', 'drop_device', end('ben')); is('nobody can switch off someone else’s phone', (await q('select 1 from private.devices')).length, 3);
await nas('eve', 'save_device', end('ben'), k, a22, 'Nowhere/Land'); is('a phone belongs to whoever signed in on it last', (await q('select mid from private.devices where endpoint = $1', [end('ben')]))[0].mid, pid('eve'));
for (let i = 0; i < 12; i++) await nas('eve', 'save_device', end('eve', i), k, a22, 'UTC'); is('10 devices at most', (await q('select 1 from private.devices where mid = $1', [pid('eve')])).length, 10);
await q(`insert into private.outbox (mid, cid, kind, ready) values ($1, $2, 'due', dev.now())`, [pid('mia'), r1]); await nas('mia', 'leave_challenge', r1); is('people who left hear nothing', await sent(), []);
await N.exec('alter table private.outbox rename to broken'); await nas('ben', 'save_device', end('ben'), k, a22, 'UTC'); ok('a broken notification never stops a message', !!await nas('cal', 'send_message', r1, 'still works')); await N.exec('alter table private.broken rename to outbox');
await q('update auth.users set is_anonymous = true where id = $1', [pid('ben')]); await nas('ben', 'save_notify', ['board'], 13); await nas('ben', 'mute_chat', r1, null); await nas('ben', 'save_style', 'ocean', 'peaks'); const mv = await nas('ben', 'start_move'); await nas('dee', 'finish_move', mv);
is('a guest who signs in keeps their phone, mutes and choices', [(await q('select mid from private.devices where endpoint = $1', [end('ben')]))[0]?.mid === pid('dee'), (await q('select 1 from public.mutes where mid = $1', [pid('dee')])).length, (await q('select off, remind from public.prefs where id = $1', [pid('dee')]))[0]], [true, 1, { off: ['board'], remind: 13 }]);
is('and their colours', (await q('select accent, back from public.prefs where id = $1', [pid('dee')]))[0], { accent: 'ocean', back: 'peaks' });
await no('odd names for colours are refused', () => nas('mia', 'save_style', 'x"><b>', ''), /check constraint/);
await nas('dee', 'delete_account'); is('a deleted account leaves no phone behind', (await q('select 1 from private.devices where mid = $1', [pid('dee')])).length, 0);
console.log(bad ? `\n${bad} FAILED` : '\nAll rules hold.'); process.exit(bad ? 1 : 0);
