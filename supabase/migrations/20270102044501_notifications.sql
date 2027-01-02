-- Notifications. Triggers put each one in private.outbox, and the "push" function (supabase/functions/push) collects and sends them.
-- Words are worked out when a notification is sent, not when it is queued, so one held overnight is still true in the morning.
-- Nothing here may ever stop someone from posting or writing: every trigger swallows its own errors.

-- ---------- TABLES ----------
-- What each person wants. "off" lists the kinds they switched off. tz is where their phone is.
alter table public.prefs add column off text[] not null default '{}' check (off <@ array['due', 'trial', 'board', 'join', 'chat']),
  add column remind int not null default 18 check (remind in (9, 13, 18)), add column tz text not null default 'UTC';
-- Chats someone muted. No end means until they turn it back on.
create table public.mutes (
  cid uuid not null references public.challenges on delete cascade,
  mid uuid not null references auth.users on delete cascade,
  until timestamptz,
  primary key (cid, mid)
);
create index mutes_mid on public.mutes (mid);
-- Phones and browsers that said yes. The address is private: whoever knows it and the keys could send to it.
create table private.devices (
  endpoint text primary key, mid uuid not null references auth.users on delete cascade, p256dh text not null, auth text not null, at timestamptz not null default now()
);
create index devices_mid on private.devices (mid);
create table private.outbox (
  id bigint generated always as identity primary key,
  mid uuid not null references auth.users on delete cascade,
  cid uuid not null references public.challenges on delete cascade,
  kind text not null, ref uuid, about uuid,
  at timestamptz not null default now(), ready timestamptz not null, taken timestamptz, tries int not null default 0
);
create index outbox_ready on private.outbox (ready);
create index outbox_mid on private.outbox (mid);
create index outbox_cid on private.outbox (cid);
create table private.reminded (
  cid uuid not null references public.challenges on delete cascade, mid uuid not null references auth.users on delete cascade, day date not null, primary key (cid, mid)
);
create index reminded_mid on private.reminded (mid);
-- One row. key proves a request to the push function came from here. vapid is the signing key the push function makes on its first run.
-- url is set by hand on the real server, and stays empty on your own computer, where nothing is sent.
create table private.push_setup (
  one boolean primary key default true check (one),
  key text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), url text, pub text, vapid jsonb
);
insert into private.push_setup default values;
alter table public.mutes enable row level security;
alter table private.devices enable row level security;
alter table private.outbox enable row level security;
alter table private.reminded enable row level security;
alter table private.push_setup enable row level security;
revoke all on public.mutes from anon, authenticated;
grant select on public.mutes to authenticated;
create policy "my own" on public.mutes for select to authenticated using (mid = (select auth.uid()));

-- ---------- QUESTIONS ----------
-- Quiet from 10 in the evening to 8 in the morning, where the person is.
create function private.daytime(tz text) returns timestamptz language sql stable set search_path = '' as
$$ select case when h >= 22 then (l::date + 1 + time '08:00') at time zone daytime.tz when h < 8 then (l::date + time '08:00') at time zone daytime.tz else now() end
   from (select now() at time zone daytime.tz l, extract(hour from now() at time zone daytime.tz) h) x $$;

create function private.is_due(starts date, sched jsonb, d date) returns boolean language sql immutable set search_path = '' as
$$ select case sched->>'t'
     when 'week' then extract(dow from d) = (sched->>'d')::int
     when 'month' then extract(day from d) = least((sched->>'d')::int, extract(day from (date_trunc('month', d::timestamp) + interval '1 month - 1 day'))::int)
     when 'days' then d > starts and (d - starts) % (sched->>'d')::int = 0
     else false end $$;

-- The day after the last update day, or the start. Updates since then count for the coming update day.
create function private.round_start(starts date, sched jsonb, tz text, today date) returns timestamptz language sql stable set search_path = '' as
$$ select coalesce((select d + 1 from (select today - g d from generate_series(1, 366) g) x where d >= starts and private.is_due(starts, sched, d) order by d desc limit 1), starts)::timestamp at time zone tz $$;

create function private.total(c uuid, m uuid) returns numeric language sql stable security definer set search_path = '' as
$$ select coalesce(sum(amount), 0) from public.entries where cid = c and mid = m and not private.voted_out(id) $$;

create function private.muted(c uuid, m uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.mutes where cid = c and mid = m and (until is null or until > now())) $$;

-- The same wording for amounts as in the app.
create function private.amount(kind text, unit text, n numeric) returns text language sql immutable set search_path = '' as
$$ select case when kind = 'money' then '$' || to_char(r, case when r = trunc(r) then 'FM999,999,999,999,999,990' else 'FM999,999,999,999,999,990.00' end)
     else trim(rtrim(to_char(r, 'FM999,999,999,999,999,990.99'), '.') || ' ' || case when kind = 'check' then case when r = 1 then 'day' else 'days' end else unit end) end
   from (select round(n, 2) r) x $$;

create function private.push_group(kind text) returns text language sql immutable set search_path = '' as
$$ select case kind when 'object' then 'trial' when 'vote' then 'trial' when 'pass' then 'board' when 'ask' then 'join' when 'in' then 'join' when 'quiet' then 'due' else kind end $$;

-- ---------- QUEUEING ----------
-- Tells the push function there is something to send. Once per change is enough.
create function private.wake() returns void language plpgsql security definer set search_path = '' as $$
declare s private.push_setup; begin
  if current_setting('push.woke', true) = 'yes' then return; end if; perform set_config('push.woke', 'yes', true);
  select * into s from private.push_setup; if s.url is null or to_regnamespace('net') is null then return; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)' using s.url, '{}'::jsonb, jsonb_build_object('content-type', 'application/json', 'x-push-key', s.key);
end $$;

create function private.tell(p uuid, kind text, c uuid, ref uuid default null, about uuid default null) returns void language plpgsql security definer set search_path = '' as $$
declare t timestamptz; begin
  select private.daytime(x.tz) into t from public.prefs x where x.id = p and not private.push_group(tell.kind) = any(x.off) and exists (select 1 from private.devices d where d.mid = p);
  if t is null or (tell.kind = 'chat' and private.muted(c, p)) then return; end if;
  insert into private.outbox (mid, cid, kind, ref, about, ready) values (p, c, tell.kind, tell.ref, tell.about, t);
  if t <= now() then perform private.wake(); end if;
end $$;

create function private.on_message() returns trigger language plpgsql security definer set search_path = '' as $$ begin
  perform private.tell(m.mid, 'chat', new.cid, new.id, new.mid) from public.members m where m.cid = new.cid and m.gone is null and m.mid <> new.mid;
  return null; exception when others then raise warning 'notification: %', sqlerrm; return null; end $$;
create trigger push_message after insert on public.messages for each row when (new.eid is null) execute function private.on_message();

create function private.on_trial() returns trigger language plpgsql security definer set search_path = '' as $$ begin
  perform private.tell(m.mid, case when m.mid = e.mid then 'object' else 'vote' end, new.cid, new.eid, new.by0)
    from public.members m join public.entries e on e.id = new.eid where m.cid = new.cid and m.gone is null and m.mid <> new.by0;
  return null; exception when others then raise warning 'notification: %', sqlerrm; return null; end $$;
create trigger push_trial after insert on public.trials for each row execute function private.on_trial();

-- Someone went past you: you were level or ahead, and now you are behind.
create function private.on_entry() returns trigger language plpgsql security definer set search_path = '' as $$
declare b numeric := private.total(new.cid, new.mid); a numeric := b - new.amount + case when tg_op = 'UPDATE' then old.amount else 0 end; begin
  perform private.tell(m.mid, 'pass', new.cid, null, new.mid) from public.members m
    where m.cid = new.cid and m.gone is null and m.mid <> new.mid and b > a and private.total(m.cid, m.mid) > 0 and private.total(m.cid, m.mid) >= a and private.total(m.cid, m.mid) < b;
  return null; exception when others then raise warning 'notification: %', sqlerrm; return null; end $$;
create trigger push_entry after insert or update of amount on public.entries for each row execute function private.on_entry();

create function private.on_request() returns trigger language plpgsql security definer set search_path = '' as $$ begin
  perform private.tell(private.lead(new.cid), 'ask', new.cid, null, new.mid);
  return null; exception when others then raise warning 'notification: %', sqlerrm; return null; end $$;
create trigger push_request after insert on public.requests for each row execute function private.on_request();

create function private.on_member() returns trigger language plpgsql security definer set search_path = '' as $$ begin
  if new.mid is distinct from auth.uid() then perform private.tell(new.mid, 'in', new.cid); end if;
  return null; exception when others then raise warning 'notification: %', sqlerrm; return null; end $$;
create trigger push_member after insert on public.members for each row execute function private.on_member();
create trigger push_member_back after update of gone on public.members for each row when (old.gone is not null and new.gone is null) execute function private.on_member();

-- A guest who signs in keeps their choices, mutes and phone.
create function private.on_moved() returns trigger language plpgsql security definer set search_path = '' as $$ begin
  update private.devices set mid = new.account where mid = new.guest;
  insert into public.mutes (cid, mid, until) select cid, new.account, until from public.mutes where mid = new.guest on conflict do nothing;
  update public.prefs p set off = g.off, remind = g.remind, tz = g.tz from public.prefs g where g.id = new.guest and p.id = new.account and p.off = '{}' and p.remind = 18 and p.tz = 'UTC';
  return null; exception when others then raise warning 'notification: %', sqlerrm; return null; end $$;
create trigger push_moved after insert on private.moved for each row execute function private.on_moved();

-- Every minute: reminders, and anything held back or not delivered the first time.
create function private.tick() returns void language plpgsql security definer set search_path = '' as $$
declare r record; last timestamptz; begin
  for r in select m.cid, m.mid, m.joined, c.starts, c.sched, c.tz, d.t, n.day from public.members m join public.challenges c on c.id = m.cid join public.prefs p on p.id = m.mid
      cross join lateral (select (now() at time zone c.tz)::date t, extract(hour from now() at time zone p.tz) h) d left join private.reminded n on n.cid = m.cid and n.mid = m.mid
      where m.gone is null and d.t between c.starts and c.ends and d.h >= p.remind and d.h < 22 and not 'due' = any(p.off) and exists (select 1 from private.devices x where x.mid = m.mid) loop
    select max(e.at) into last from public.entries e where e.cid = r.cid and e.mid = r.mid;
    if r.sched->>'t' <> 'any' then
      continue when r.day = r.t or not private.is_due(r.starts, r.sched, r.t);
      if last is null or last < private.round_start(r.starts, r.sched, r.tz, r.t) then perform private.tell(r.mid, 'due', r.cid); end if;
    else                                                   -- no schedule: a nudge after 3 quiet days, then once a week at most
      continue when r.day > r.t - 7 or now() < greatest(last, r.joined, r.starts::timestamp at time zone r.tz) + interval '3 days';
      perform private.tell(r.mid, 'quiet', r.cid);
    end if;
    insert into private.reminded values (r.cid, r.mid, r.t) on conflict (cid, mid) do update set day = excluded.day;
  end loop;
  if exists (select 1 from private.outbox where ready <= now() and (taken is null or taken < now() - interval '2 minutes')) then perform private.wake(); end if;
end $$;

-- ---------- SENDING (only the push function can call these) ----------
-- What one notification says, or nothing when it is no longer true.
create function private.push_text(o private.outbox, out title text, out body text, out hash text) language plpgsql stable security definer set search_path = '' as $$
declare c public.challenges; who text; e public.entries; begin
  select * into c from public.challenges where id = o.cid;
  if c.id is null or not private.is_in(o.cid, o.mid) or exists (select 1 from public.prefs p where p.id = o.mid and private.push_group(o.kind) = any(p.off)) then return; end if;
  title := c.title; hash := '#c-' || c.id;
  select name into who from public.members where cid = o.cid and mid = o.about;
  if o.kind = 'chat' then
    if private.muted(o.cid, o.mid) then return; end if;
    select who || ': ' || m.text into body from public.messages m where m.id = o.ref; hash := hash || '/chat';
  elsif o.kind in ('object', 'vote') then
    select * into e from public.entries where id = o.ref;
    if e.id is null or coalesce(private.trial_done(o.ref), true) or exists (select 1 from public.votes v where v.eid = o.ref and v.mid = o.mid and v.final) then return; end if;
    body := case when o.kind = 'object' then who || ' objected to your update: ' else 'A trial needs your vote: ' end || case when e.source <> '' then e.source || ', ' else '' end || private.amount(c.kind, c.unit, e.amount) || '.';
    hash := hash || '/t-' || o.ref;
  elsif o.kind = 'pass' then
    if private.total(o.cid, o.about) > private.total(o.cid, o.mid) and private.is_in(o.cid, o.about) then body := who || ' passed you. You''re number ' || private.position(o.cid, o.mid) || ' now.'; end if;
  elsif o.kind = 'ask' then
    if private.lead(o.cid) = o.mid then select q.name || ' is asking to join.' into body from public.requests q where q.cid = o.cid and q.mid = o.about; end if;
  elsif o.kind = 'in' then body := 'You''re in. Tap to see the challenge.';
  elsif o.kind = 'due' then body := 'Your update is due today.';
  elsif o.kind = 'quiet' then
    select 'You haven''t posted in ' || floor(extract(epoch from now() - greatest(max(x.at), (select joined from public.members where cid = o.cid and mid = o.mid), c.starts::timestamp at time zone c.tz)) / 86400) || ' days.' into body from public.entries x where x.cid = o.cid and x.mid = o.mid;
  end if;
end $$;

create function private.push_check(key text) returns void language plpgsql stable security definer set search_path = '' as
$$ begin if not exists (select 1 from private.push_setup s where s.key = push_check.key) then raise exception 'Not allowed.'; end if; end $$;

-- Hands out what is ready. Chat held overnight arrives as one notification for each challenge.
create function public.push_take(key text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare ids bigint[]; items jsonb; begin
  perform private.push_check(push_take.key);
  delete from private.outbox where (tries >= 3 and taken < now() - interval '2 minutes') or at < now() - interval '2 days';
  with u as (update private.outbox set taken = now(), tries = tries + 1 where id in (
    select id from private.outbox where ready <= now() and (taken is null or taken < now() - interval '2 minutes') order by id limit 200 for update skip locked) returning id) select array_agg(id) into ids from u;
  select jsonb_agg(to_jsonb(g) order by g.ids) into items from (
    select array_agg(o.id order by o.id) ids, o.kind, t.title, t.hash, case when count(*) > 1 then count(*) || ' new messages' || E'\n' else '' end || string_agg(t.body, E'\n' order by o.id) body,
      (select jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth)) from private.devices d where d.mid = o.mid) devices
    from private.outbox o cross join lateral private.push_text(o) t where o.id = any(ids) and t.body is not null
    group by o.mid, o.cid, o.kind, t.title, t.hash, case when o.kind = 'chat' and o.ready > o.at then 0 else o.id end) g where g.devices is not null;
  -- No longer true, or nobody to send it to.
  delete from private.outbox where id = any(ids) and not exists (select 1 from jsonb_array_elements(coalesce(items, '[]')) i where i->'ids' @> to_jsonb(id));
  return jsonb_build_object('vapid', (select vapid from private.push_setup), 'items', coalesce(items, '[]'));
end $$;

create function public.push_done(key text, done bigint[], dead text[]) returns void language plpgsql security definer set search_path = '' as $$ begin
  perform private.push_check(push_done.key);
  delete from private.outbox where id = any(done); delete from private.devices where endpoint = any(dead);
end $$;

-- Keeps the signing key the push function made, unless there already is one.
create function public.push_start(key text, pub text, vapid jsonb) returns void language plpgsql security definer set search_path = '' as $$ begin
  perform private.push_check(push_start.key);
  update private.push_setup s set pub = push_start.pub, vapid = push_start.vapid where s.vapid is null;
end $$;

-- ---------- CHANGES PEOPLE MAKE ----------
create function public.push_key() returns text language sql stable security definer set search_path = '' as $$ select pub from private.push_setup $$;

-- Only real push services are accepted, because the server sends to this address.
create function public.save_device(endpoint text, p256dh text, auth text, tz text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); z text := coalesce((select n.name from pg_catalog.pg_timezone_names n where n.name = save_device.tz), 'UTC'); begin
  if char_length(endpoint) > 1000 or endpoint !~ '^https://(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'
    or p256dh !~ '^[A-Za-z0-9_-]{87}$' or save_device.auth !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'This browser''s notifications can''t be used here.'; end if;
  insert into private.devices as d (endpoint, mid, p256dh, auth) values (save_device.endpoint, me, save_device.p256dh, save_device.auth)
    on conflict on constraint devices_pkey do update set mid = excluded.mid, p256dh = excluded.p256dh, auth = excluded.auth, at = now();
  delete from private.devices d where d.mid = me and d.endpoint in (select x.endpoint from private.devices x where x.mid = me order by x.at desc, x.endpoint offset 10);
  insert into public.prefs as p (id, tz) values (me, z) on conflict (id) do update set tz = excluded.tz where p.tz <> excluded.tz;
end $$;

create function public.drop_device(endpoint text) returns void language sql security definer set search_path = '' as
$$ delete from private.devices d where d.endpoint = drop_device.endpoint and d.mid = private.me() $$;

create function public.save_notify(off text[], remind int) returns void language sql security definer set search_path = '' as
$$ insert into public.prefs as p (id, off, remind) values (private.me(), save_notify.off, save_notify.remind) on conflict (id) do update set off = excluded.off, remind = excluded.remind $$;

-- hours: how long. Nothing means until turned back on, and 0 turns it back on.
create function public.mute_chat(challenge uuid, hours int) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.must_be_in(challenge); begin
  if hours < 0 or hours > 8760 then raise exception 'Choose how long to mute it.'; end if;
  if hours = 0 then delete from public.mutes m where m.cid = challenge and m.mid = me; return; end if;
  insert into public.mutes as m (cid, mid, until) values (challenge, me, now() + make_interval(hours => hours)) on conflict (cid, mid) do update set until = excluded.until;
end $$;

-- ---------- WHO CAN CALL WHAT ----------
revoke execute on all functions in schema public from public, anon;
revoke execute on function public.push_take(text), public.push_done(text, bigint[], text[]), public.push_start(text, text, jsonb) from authenticated;
grant execute on function public.push_key(), public.save_device(text, text, text, text), public.drop_device(text), public.save_notify(text[], int), public.mute_chat(uuid, int) to authenticated;
revoke execute on function private.daytime(text), private.is_due(date, jsonb, date), private.round_start(date, jsonb, text, date), private.total(uuid, uuid), private.muted(uuid, uuid), private.amount(text, text, numeric),
  private.push_group(text), private.wake(), private.tell(uuid, text, uuid, uuid, uuid), private.on_message(), private.on_trial(), private.on_entry(), private.on_request(), private.on_member(), private.on_moved(),
  private.tick(), private.push_text(private.outbox), private.push_check(text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.push_take(text), public.push_done(text, bigint[], text[]), public.push_start(text, text, jsonb) to service_role;
  end if;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then alter publication supabase_realtime add table public.mutes; end if;
  -- Only on the real server: the web requests and the clock.
  if exists (select 1 from pg_available_extensions where name = 'pg_net') and exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_net; create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('notifications', '* * * * *', 'select private.tick()');
    perform cron.schedule('notifications-tidy', '17 4 * * *', $c$delete from cron.job_run_details where end_time < now() - interval '2 days'$c$);
  end if;
end $$;
