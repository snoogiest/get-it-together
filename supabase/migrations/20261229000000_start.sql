-- Get It Together: the database and every rule the server enforces.
-- How it works: the app may only READ tables, and row-level security decides which rows each person sees.
-- Every CHANGE goes through one of the functions near the end, which check the rules and set the time themselves.
-- Functions in "private" can't be called from outside.

create schema if not exists private;

-- ---------- TABLES ----------
create table public.accounts (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  pic text not null default '',
  created timestamptz not null default now()
);
create table public.prefs (
  id uuid primary key references auth.users on delete cascade,
  look text not null default '' check (look in ('', 'light', 'dark'))
);
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 60),
  kind text not null check (kind in ('money', 'count', 'check')),
  unit text not null default '' check (char_length(unit) <= 16),
  starts date not null,
  ends date not null check (ends >= starts),
  goal numeric not null default 0 check (goal >= 0 and goal < 1e15),
  rules text[] not null default '{}',
  milestones jsonb not null default '[]',
  sched jsonb not null default '{"t":"any","d":0}',
  solo boolean not null default false,
  tz text not null,                     -- one time zone per challenge: "today" and deadlines are the same for everyone
  code text not null unique,
  by uuid,
  pic text not null default '',
  created timestamptz not null default now()
);
-- People who leave are marked, never removed. mid has no link to auth.users, so scores outlive a deleted account.
create table public.members (
  cid uuid not null references public.challenges on delete cascade,
  mid uuid not null,
  name text not null check (char_length(name) between 1 and 30),
  joined timestamptz not null default now(),
  gone timestamptz,
  left_pos int,
  deleted boolean not null default false,
  out text not null default '' check (out in ('', 'kicked', 'banned')),
  primary key (cid, mid)
);
create unique index members_name on public.members (cid, lower(name)) where gone is null;
create index members_mid on public.members (mid);
-- Everyone who joins is approved first.
create table public.requests (
  cid uuid not null references public.challenges on delete cascade,
  mid uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  title text not null,                  -- the challenge's name, which they can't look up while waiting
  at timestamptz not null default now(),
  primary key (cid, mid)
);
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  cid uuid not null references public.challenges on delete cascade,
  mid uuid not null,
  amount numeric not null check (amount > 0 and amount < 1e15),
  source text not null default '' check (char_length(source) <= 80),
  note text not null default '' check (char_length(note) <= 200),
  date date not null,
  photo text not null default '',
  at timestamptz not null default now()
);
create index entries_cid on public.entries (cid);
create table public.trials (
  eid uuid primary key references public.entries on delete cascade,
  cid uuid not null references public.challenges on delete cascade,
  by0 uuid not null,
  at timestamptz not null default now(),
  due timestamptz not null
);
create index trials_cid on public.trials (cid);
create table public.votes (
  eid uuid not null references public.trials on delete cascade,
  cid uuid not null references public.challenges on delete cascade,
  mid uuid not null,
  side text not null check (side in ('object', 'allow')),
  final boolean not null default false,
  at timestamptz not null default now(),
  primary key (eid, mid)
);
create index votes_cid on public.votes (cid);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  cid uuid not null references public.challenges on delete cascade,
  eid uuid references public.trials on delete cascade,   -- empty = group chat
  mid uuid not null,
  side text not null default '' check (side in ('', 'object', 'allow')),
  text text not null check (char_length(text) between 1 and 1000),
  at timestamptz not null default now()
);
create index messages_cid on public.messages (cid, at);
create table private.lookups (mid uuid not null, at timestamptz not null default now());
create index lookups_mid on private.lookups (mid, at);

-- ---------- QUESTIONS THE RULES ASK ----------
create function private.is_in(c uuid, m uuid default auth.uid()) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where cid = c and mid = m and gone is null) $$;

-- Whoever made the challenge runs it. If they leave, it passes to whoever has been in it longest.
create function private.lead(c uuid) returns uuid language sql stable security definer set search_path = '' as
$$ select m.mid from public.members m join public.challenges ch on ch.id = m.cid
   where m.cid = c and m.gone is null order by (m.mid = ch.by) desc nulls last, m.joined, m.mid limit 1 $$;

create function private.today(c uuid) returns date language sql stable security definer set search_path = '' as
$$ select (now() at time zone tz)::date from public.challenges where id = c $$;

-- First update day from a date on, or nothing. Day 31 means the last day of the month.
create function private.next_due(starts date, sched jsonb, from_day date) returns date language sql immutable set search_path = '' as
$$ select d from (select from_day + g as d from generate_series(0, 799) g) x
   where case sched->>'t'
     when 'week' then extract(dow from d) = (sched->>'d')::int
     when 'month' then extract(day from d) = least((sched->>'d')::int, extract(day from (date_trunc('month', d::timestamp) + interval '1 month - 1 day'))::int)
     when 'days' then d > starts and (d - starts) % (sched->>'d')::int = 0
     else false end
   order by d limit 1 $$;

-- A trial closes when the next update day begins, or after 7 days without a schedule, but never in under 24 hours.
create function private.trial_due(starts date, sched jsonb, tz text, opened timestamptz) returns timestamptz language sql stable set search_path = '' as
$$ select greatest(opened + interval '24 hours',
     coalesce(private.next_due(starts, sched, (opened at time zone tz)::date + 1)::timestamp at time zone tz, opened + interval '7 days')) $$;

-- Only people who were in the group when it opened have a say.
create function private.juror(e uuid, m uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.trials t join public.members x on x.cid = t.cid where t.eid = e and x.mid = m and x.gone is null and x.joined <= t.at) $$;

create function private.trial_done(e uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select now() >= t.due or not exists (
     select 1 from public.members m left join public.votes v on v.eid = t.eid and v.mid = m.mid
     where m.cid = t.cid and m.gone is null and m.joined <= t.at and not coalesce(v.final, false))
   from public.trials t where t.eid = e $$;

create function private.voted_out(e uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce(private.trial_done(e), false) and
     (select count(*) filter (where side = 'object') > count(*) filter (where side = 'allow') from public.votes where eid = e) $$;

create function private.position(c uuid, m uuid) returns int language sql stable security definer set search_path = '' as
$$ select pos::int from (
     select x.mid, rank() over (order by coalesce(sum(e.amount), 0) desc) pos
     from public.members x left join public.entries e on e.cid = x.cid and e.mid = x.mid and not private.voted_out(e.id)
     where x.cid = c and x.gone is null group by x.mid) r where mid = m $$;

-- Another person's name and picture are visible in a shared challenge, or when they ask to join one I run.
create function private.can_see(p uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select p = auth.uid()
     or exists (select 1 from public.members a join public.members b on b.cid = a.cid where a.mid = auth.uid() and a.gone is null and b.mid = p)
     or exists (select 1 from public.requests r where r.mid = p and private.lead(r.cid) = auth.uid()) $$;

-- ---------- WHO CAN READ WHAT ----------
do $$ declare t text; begin
  foreach t in array array['accounts','prefs','challenges','members','requests','entries','trials','votes','messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
  foreach t in array array['entries','trials','votes','messages'] loop
    execute format('create policy "members read" on public.%I for select to authenticated using (private.is_in(cid))', t);
  end loop;
end $$;
alter table private.lookups enable row level security;
create policy "people I share a challenge with" on public.accounts for select to authenticated using (private.can_see(id));
create policy "my own" on public.prefs for select to authenticated using (id = auth.uid());
create policy "members read" on public.challenges for select to authenticated using (private.is_in(id));
-- People who left, or were removed, can still see that about themselves and nothing else.
create policy "members, and my own" on public.members for select to authenticated using (mid = auth.uid() or private.is_in(cid));
create policy "mine, or for a challenge I run" on public.requests for select to authenticated using (mid = auth.uid() or private.lead(cid) = auth.uid());

-- ---------- CHECKS SHARED BY THE CHANGES ----------
-- Errors with code P0001 are written for people to read.
create function private.no(why text) returns void language plpgsql set search_path = '' as $$ begin raise exception '%', why; end $$;
create function private.me() returns uuid language plpgsql stable set search_path = '' as
$$ begin if auth.uid() is null then raise exception 'Sign in first.'; end if; return auth.uid(); end $$;
create function private.must_be_in(c uuid) returns uuid language plpgsql stable security definer set search_path = '' as
$$ begin if not private.is_in(c, private.me()) then raise exception 'You are not in this challenge.'; end if; return auth.uid(); end $$;
create function private.must_lead(c uuid) returns uuid language plpgsql stable security definer set search_path = '' as
$$ begin if private.lead(c) is distinct from private.me() then raise exception 'Only the person running this challenge can do that.'; end if; return auth.uid(); end $$;
-- Changes to one challenge wait for each other, so two at the same moment can't slip past a rule.
create function private.hold(c uuid) returns void language plpgsql security definer set search_path = '' as
$$ begin perform 1 from public.challenges where id = c for update; if not found then raise exception 'This challenge no longer exists.'; end if; end $$;
create function private.own_file(f text, old text default '') returns text language plpgsql stable set search_path = '' as
$$ begin f := coalesce(f, ''); if f <> '' and f <> coalesce(old, '') and f !~ ('^' || auth.uid()::text || '/[A-Za-z0-9-]{8,64}$') then raise exception 'That picture could not be used.'; end if; return f; end $$;
create function private.free_name(c uuid, m uuid, n text) returns text language plpgsql stable security definer set search_path = '' as
$$ begin n := trim(coalesce(n, '')); if n = '' then raise exception 'Enter a name.'; end if;
  if exists (select 1 from public.members where cid = c and mid <> m and gone is null and lower(name) = lower(n)) then raise exception 'Someone here already uses that name.'; end if; return n; end $$;

create function private.depart(c uuid, m uuid, how text, account_deleted boolean default false) returns void language sql security definer set search_path = '' as
$$ update public.members set left_pos = private.position(c, m), gone = now(), out = how, deleted = account_deleted where cid = c and mid = m and gone is null $$;

create function private.new_code() returns text language plpgsql security definer set search_path = '' as $$
declare a constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea; r text; begin
  loop
    r := ''; b := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    for i in 0..5 loop r := r || substr(a, 1 + get_byte(b, i) % 31, 1); end loop;
    exit when not exists (select 1 from public.challenges where code = r);
  end loop; return r;
end $$;

-- Checks the options of a challenge and returns them tidied.
create function private.options(p jsonb) returns public.challenges language plpgsql stable set search_path = '' as $$
declare r public.challenges; t text := coalesce(p->'sched'->>'t', 'any'); d int := coalesce((p->'sched'->>'d')::int, 0); begin
  r.title := trim(coalesce(p->>'title', '')); if r.title = '' then raise exception 'Give the challenge a name.'; end if;
  r.kind := p->>'kind'; r.unit := case when r.kind = 'count' then coalesce(p->>'unit', '') else '' end;
  r.starts := (p->>'start')::date; r.ends := (p->>'end')::date;
  if r.starts is null or r.ends is null then raise exception 'Choose a start and end date.'; end if;
  if r.ends < r.starts then raise exception 'The end date is before the start date.'; end if;
  r.goal := coalesce((p->>'goal')::numeric, 0);
  r.rules := coalesce(array(select jsonb_array_elements_text(coalesce(p->'rules', '[]'))), '{}');
  if char_length(array_to_string(r.rules, '')) > 4000 then raise exception 'The rules are too long.'; end if;
  r.milestones := coalesce((select jsonb_agg(jsonb_build_object('at', (m->>'at')::numeric, 'label', left(coalesce(m->>'label', ''), 50))) from jsonb_array_elements(coalesce(p->'milestones', '[]')) m), '[]');
  if jsonb_array_length(r.milestones) > 100 then raise exception 'That is too many milestones.'; end if;
  if not (case t when 'any' then true when 'week' then d between 0 and 6 when 'month' then d between 1 and 31 when 'days' then d between 1 and 365 else false end) then raise exception 'Choose when updates are due.'; end if;
  r.sched := jsonb_build_object('t', t, 'd', case when t = 'any' then 0 else d end);
  r.solo := coalesce((p->>'solo')::boolean, false);
  return r;
end $$;

-- ---------- CHANGES: accounts ----------
create function public.save_account(name text, pic text default '') returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); n text := trim(coalesce(save_account.name, '')); old public.accounts; begin
  if n = '' then raise exception 'Enter a name.'; end if;
  select * into old from public.accounts a where a.id = me;
  insert into public.accounts as a (id, name, pic) values (me, n, private.own_file(save_account.pic, old.pic)) on conflict (id) do update set name = excluded.name, pic = excluded.pic;
  -- A new account name follows you into challenges where you used the old one, unless someone there already has it.
  update public.members m set name = n where m.mid = me and m.gone is null and m.name = old.name
    and not exists (select 1 from public.members x where x.cid = m.cid and x.mid <> me and x.gone is null and lower(x.name) = lower(n));
end $$;

create function public.save_look(look text) returns void language sql security definer set search_path = '' as
$$ insert into public.prefs as p (id, look) values (private.me(), save_look.look) on conflict (id) do update set look = excluded.look $$;

-- The name becomes "Deleted user" and the picture goes. Scores stay, so the group's history still adds up.
create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); c uuid; begin
  for c in select m.cid from public.members m where m.mid = me order by m.cid loop
    perform private.hold(c);
    if not exists (select 1 from public.members m where m.cid = c and m.mid <> me and m.gone is null) and private.is_in(c, me) then
      delete from public.challenges where id = c;      -- nobody else is left in it
    else
      perform private.depart(c, me, '', true);
    end if;
  end loop;
  update public.members set name = 'Deleted user', deleted = true where mid = me;
  update public.challenges set pic = '' where pic like me::text || '/%';
  update public.entries set photo = '' where mid = me;  -- photos are deleted with the account
  delete from private.lookups where mid = me;
  delete from auth.users where id = me;                 -- takes the account, settings and requests with it
end $$;

-- ---------- CHANGES: challenges ----------
create function public.create_challenge(options jsonb, name text, tz text) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); r public.challenges := private.options(options); c uuid; begin
  if not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = create_challenge.tz) then raise exception 'That time zone is not known.'; end if;
  insert into public.challenges (title, kind, unit, starts, ends, goal, rules, milestones, sched, solo, tz, code, by, pic)
  values (r.title, r.kind, r.unit, r.starts, r.ends, r.goal, r.rules, r.milestones, r.sched, r.solo, create_challenge.tz, private.new_code(), me, private.own_file(options->>'pic')) returning id into c;
  insert into public.members (cid, mid, name) values (c, me, private.free_name(c, me, create_challenge.name));
  return c;
end $$;

create function public.edit_challenge(challenge uuid, options jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare r public.challenges := private.options(options); old public.challenges; begin
  perform private.hold(challenge); perform private.must_lead(challenge); select * into old from public.challenges where id = challenge;
  if r.kind <> old.kind and exists (select 1 from public.entries where cid = challenge) then raise exception 'What you count can''t change once people have posted.'; end if;
  if r.solo and exists (select 1 from public.members where cid = challenge and mid <> auth.uid() and gone is null) then raise exception 'Other people are in this challenge.'; end if;
  update public.challenges set title = r.title, kind = r.kind, unit = r.unit, starts = r.starts, ends = r.ends, goal = r.goal, rules = r.rules, milestones = r.milestones,
    sched = r.sched, solo = r.solo, pic = private.own_file(options->>'pic', old.pic) where id = challenge;
end $$;

create function public.delete_challenge(challenge uuid) returns void language plpgsql security definer set search_path = '' as
$$ begin perform private.hold(challenge); perform private.must_lead(challenge); delete from public.challenges where id = challenge; end $$;

-- ---------- CHANGES: joining and leaving ----------
-- Finds a challenge by its code. Answers nothing for a wrong code, and stops after 20 tries an hour.
create function public.find_challenge(code text) returns table (id uuid, title text, rules text[], ends date, state text) language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(me::text, 1));
  delete from private.lookups l where l.mid = me and l.at < now() - interval '1 hour';
  if (select count(*) from private.lookups l where l.mid = me) >= 20 then raise exception 'Too many tries. Wait an hour and try again.'; end if;
  insert into private.lookups (mid) values (me);
  return query select c.id, c.title, c.rules, c.ends, case
      when m.gone is null and m.mid is not null then 'in' when m.out = 'banned' then 'banned'
      when exists (select 1 from public.requests q where q.cid = c.id and q.mid = me) then 'waiting'
      when private.today(c.id) > c.ends then 'finished' else 'open' end
    from public.challenges c left join public.members m on m.cid = c.id and m.mid = me
    where not c.solo and c.code = upper(regexp_replace(find_challenge.code, '\s', '', 'g'));
end $$;

create function public.ask_to_join(code text, name text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); f record; begin
  select * into f from public.find_challenge(ask_to_join.code);
  if f.id is null then return 'unknown'; end if;        -- not an error, so the try still counts
  perform private.hold(f.id);
  if f.state in ('in', 'banned', 'finished') then return f.state; end if;
  insert into public.requests as q (cid, mid, name, title) values (f.id, me, private.free_name(f.id, me, ask_to_join.name), f.title) on conflict (cid, mid) do update set name = excluded.name;
  return 'waiting';
end $$;

create function public.cancel_request(challenge uuid) returns void language sql security definer set search_path = '' as
$$ delete from public.requests where cid = challenge and mid = private.me() $$;

create function public.answer_request(challenge uuid, person uuid, let_in boolean) returns void language plpgsql security definer set search_path = '' as $$
declare q public.requests; begin
  perform private.hold(challenge); perform private.must_lead(challenge);
  delete from public.requests where cid = challenge and mid = person returning * into q;
  if q.mid is null then raise exception 'They are no longer asking to join.'; end if;
  if not coalesce(let_in, false) then return; end if;
  if (select solo from public.challenges where id = challenge) then raise exception 'This challenge is for one person.'; end if;
  if exists (select 1 from public.members where cid = challenge and mid = person and out = 'banned') then raise exception 'Unban them first.'; end if;
  insert into public.members as m (cid, mid, name) values (challenge, person, private.free_name(challenge, person, q.name))
    on conflict (cid, mid) do update set name = excluded.name, joined = now(), gone = null, left_pos = null, out = '' where m.gone is not null;
end $$;

create function public.rename_me(challenge uuid, name text) returns void language plpgsql security definer set search_path = '' as
$$ declare me uuid := private.must_be_in(challenge); begin perform private.hold(challenge); update public.members m set name = private.free_name(challenge, me, rename_me.name) where m.cid = challenge and m.mid = me; end $$;

create function public.leave_challenge(challenge uuid) returns void language plpgsql security definer set search_path = '' as
$$ begin perform private.hold(challenge); perform private.depart(challenge, private.must_be_in(challenge), ''); end $$;

create function public.remove_member(challenge uuid, person uuid, ban boolean) returns void language plpgsql security definer set search_path = '' as $$ begin
  perform private.hold(challenge); if private.must_lead(challenge) = person then raise exception 'You can''t remove yourself.'; end if;
  if not private.is_in(challenge, person) then raise exception 'They are no longer in this challenge.'; end if;
  perform private.depart(challenge, person, case when ban then 'banned' else 'kicked' end);
end $$;

create function public.unban(challenge uuid, person uuid) returns void language plpgsql security definer set search_path = '' as
$$ begin perform private.hold(challenge); perform private.must_lead(challenge); update public.members set out = 'kicked' where cid = challenge and mid = person and out = 'banned'; end $$;

-- ---------- CHANGES: updates ----------
create function private.my_entry(e uuid) returns public.entries language plpgsql security definer set search_path = '' as $$
declare r public.entries; begin
  select * into r from public.entries where id = e; if r.id is null then raise exception 'This update was removed.'; end if;
  perform private.hold(r.cid); if private.must_be_in(r.cid) <> r.mid then raise exception 'You can only change your own updates.'; end if;
  if exists (select 1 from public.trials where eid = e) then raise exception 'This update has been in a trial, so it can''t change.'; end if; return r;
end $$;

create function public.post_entry(challenge uuid, amount numeric, source text default '', note text default '', date date default null, photo text default '') returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := private.must_be_in(challenge); c public.challenges; t date; d date; e uuid; begin
  perform private.hold(challenge); select * into c from public.challenges where id = challenge; t := private.today(challenge);
  if t < c.starts then raise exception 'This challenge hasn''t started.'; end if; if t > c.ends then raise exception 'This challenge has finished.'; end if;
  d := case when c.kind = 'check' then t else coalesce(post_entry.date, t) end;
  if d < c.starts or d > t then raise exception 'Choose a date between the start and today.'; end if;
  if c.kind = 'check' and exists (select 1 from public.entries x where x.cid = challenge and x.mid = me and x.date = d) then raise exception 'You already checked in today.'; end if;
  if c.kind <> 'check' and not coalesce(post_entry.amount > 0, false) then raise exception 'Enter an amount above zero.'; end if;
  insert into public.entries (cid, mid, amount, source, note, date, photo) values (challenge, me, case when c.kind = 'check' then 1 else post_entry.amount end,
    coalesce(post_entry.source, ''), coalesce(post_entry.note, ''), d, private.own_file(post_entry.photo)) returning id into e; return e;
end $$;

create function public.edit_entry(entry uuid, amount numeric, source text default '', note text default '', date date default null, photo text default '') returns void language plpgsql security definer set search_path = '' as $$
declare old public.entries := private.my_entry(entry); c public.challenges; d date; begin
  select * into c from public.challenges where id = old.cid; d := case when c.kind = 'check' then old.date else coalesce(edit_entry.date, old.date) end;
  if d <> old.date and (d < c.starts or d > least(private.today(c.id), c.ends)) then raise exception 'Choose a date between the start and today.'; end if;
  if c.kind <> 'check' and not coalesce(edit_entry.amount > 0, false) then raise exception 'Enter an amount above zero.'; end if;
  update public.entries x set amount = case when c.kind = 'check' then 1 else edit_entry.amount end, source = coalesce(edit_entry.source, ''), note = coalesce(edit_entry.note, ''), date = d, photo = private.own_file(edit_entry.photo, old.photo) where x.id = entry;
end $$;

create function public.delete_entry(entry uuid) returns void language plpgsql security definer set search_path = '' as
$$ declare r public.entries := private.my_entry(entry); begin delete from public.entries where id = r.id; end $$;

-- ---------- CHANGES: trials and chat ----------
create function private.open_trial(e uuid) returns public.trials language plpgsql security definer set search_path = '' as $$
declare t public.trials; begin
  select * into t from public.trials where eid = e; if t.eid is null then raise exception 'There is no trial for this update.'; end if;
  perform private.hold(t.cid); perform private.must_be_in(t.cid);
  if private.trial_done(e) then raise exception 'This trial is closed.'; end if;
  if not private.juror(e, auth.uid()) then raise exception 'You joined after this trial started, so you can read it but not vote.'; end if;
  if exists (select 1 from public.votes where eid = e and mid = auth.uid() and final) then raise exception 'You already finalized your decision.'; end if; return t;
end $$;

create function public.object_to(entry uuid, reason text) returns void language plpgsql security definer set search_path = '' as $$
declare e public.entries; c public.challenges; me uuid; begin
  select * into e from public.entries where id = entry; if e.id is null then raise exception 'This update was removed.'; end if;
  perform private.hold(e.cid); me := private.must_be_in(e.cid); select * into c from public.challenges where id = e.cid;
  if e.mid = me then raise exception 'You can''t object to your own update.'; end if;
  if not private.is_in(e.cid, e.mid) then raise exception 'They are no longer in this challenge.'; end if;
  if trim(coalesce(reason, '')) = '' then raise exception 'Explain your objection first.'; end if;
  if exists (select 1 from public.trials where eid = entry) then raise exception 'This update has already been in a trial.'; end if;
  insert into public.trials (eid, cid, by0, due) values (entry, e.cid, me, private.trial_due(c.starts, c.sched, c.tz, now()));
  -- The person who posted starts on Allow only if they have a say, which they lose by joining again after posting.
  insert into public.votes (eid, cid, mid, side) values (entry, e.cid, e.mid, 'allow'), (entry, e.cid, me, 'object');
  insert into public.messages (cid, eid, mid, side, text) values (e.cid, entry, me, 'object', trim(reason));
end $$;

create function public.choose_side(entry uuid, side text) returns void language plpgsql security definer set search_path = '' as
$$ declare t public.trials := private.open_trial(entry); begin
  insert into public.votes as v (eid, cid, mid, side) values (entry, t.cid, auth.uid(), choose_side.side) on conflict (eid, mid) do update set side = excluded.side, at = now(); end $$;

create function public.finalize(entry uuid) returns void language plpgsql security definer set search_path = '' as
$$ declare t public.trials := private.open_trial(entry); begin
  update public.votes set final = true, at = now() where eid = t.eid and mid = auth.uid(); if not found then raise exception 'Choose a side first.'; end if; end $$;

create function public.send_message(challenge uuid, text text, entry uuid default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid; s text := ''; t public.trials; r uuid; begin
  if entry is not null then
    t := private.open_trial(entry); if t.cid <> challenge then raise exception 'There is no trial for this update.'; end if;
    select v.side into s from public.votes v where v.eid = entry and v.mid = auth.uid(); if s is null then raise exception 'Choose a side first.'; end if;
  end if;
  me := private.must_be_in(challenge);
  if (select solo from public.challenges where id = challenge) then raise exception 'This challenge has no chat.'; end if;
  if (select count(*) from public.messages m where m.mid = me and m.at > now() - interval '1 minute') >= 30 then raise exception 'Slow down a little, then try again.'; end if;
  insert into public.messages (cid, eid, mid, side, text) values (challenge, entry, me, s, trim(send_message.text)) returning id into r; return r;
end $$;

-- Your own chat messages only. What is said in a trial stays.
create function public.delete_message(message uuid) returns void language sql security definer set search_path = '' as
$$ delete from public.messages where id = message and mid = private.me() and eid is null and private.is_in(cid) $$;

-- ---------- PICTURES ----------
-- Kept in a private store. People add to and delete from their own folder, and see pictures from people they share a challenge with.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('pics', 'pics', false, 5242880, array['image/jpeg']) on conflict (id) do nothing;
create function private.owner_of(path text) returns uuid language sql immutable set search_path = '' as
$$ select case when split_part(path, '/', 1) ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then split_part(path, '/', 1)::uuid end $$;
create policy "add my own pictures" on storage.objects for insert to authenticated with check (bucket_id = 'pics' and private.owner_of(name) = auth.uid());
create policy "delete my own pictures" on storage.objects for delete to authenticated using (bucket_id = 'pics' and private.owner_of(name) = auth.uid());
create policy "see pictures from my challenges" on storage.objects for select to authenticated using (bucket_id = 'pics' and private.can_see(private.owner_of(name)));

-- ---------- WHO CAN CALL WHAT ----------
-- Guests count as signed in ("authenticated"). Someone with no session at all ("anon") can do nothing.
revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on all functions in schema public to authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_in(uuid, uuid), private.lead(uuid), private.can_see(uuid), private.owner_of(text) to authenticated;

-- ---------- LIVE UPDATES ----------
do $$ begin if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
  alter publication supabase_realtime add table public.accounts, public.prefs, public.challenges, public.members, public.requests, public.entries, public.trials, public.votes, public.messages;
end if; end $$;
