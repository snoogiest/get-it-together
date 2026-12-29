-- Moving a guest's challenges to an account they sign in to on the same device.
-- While still a guest, the app gets a secret that works once, for an hour. After signing in, it hands the secret back,
-- which proves both belong to the same person. Nobody can name someone else's guest and take what is theirs.
create table private.moves (secret text primary key, guest uuid not null unique, at timestamptz not null default now());
-- Pictures stay in the guest's folder, so remember who that folder belongs to now.
create table private.moved (guest uuid primary key, account uuid not null, at timestamptz not null default now());
create index moved_account on private.moved (account);
alter table private.moves enable row level security;
alter table private.moved enable row level security;

create function private.is_guest(p uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce((select u.is_anonymous from auth.users u where u.id = p), false) $$;

create function public.start_move() returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); s text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); begin
  if not private.is_guest(me) then raise exception 'You are already signed in.'; end if;
  insert into private.moves as m (secret, guest) values (encode(sha256(s::bytea), 'hex'), me) on conflict (guest) do update set secret = excluded.secret, at = now();
  return s;
end $$;

create function public.finish_move(secret text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); old uuid; g public.members; a public.members; begin
  if private.is_guest(me) then raise exception 'Sign in first.'; end if;
  delete from private.moves m where m.secret = encode(sha256(finish_move.secret::bytea), 'hex') and m.at > now() - interval '1 hour' returning m.guest into old;
  if old is null or old = me or not private.is_guest(old) then raise exception 'The challenges on this device could not be moved.'; end if;
  for g in select * from public.members m where m.mid = old order by m.cid loop
    perform private.hold(g.cid);
    a := null; select * into a from public.members m where m.cid = g.cid and m.mid = me;
    if a.out = 'banned' or (a.mid is not null and g.out = 'banned') then
      perform private.depart(g.cid, old, '', true); continue;      -- a ban isn't undone by signing in
    end if;
    if a.mid is null then update public.members set mid = me where cid = g.cid and mid = old;
    elsif a.gone is not null and g.gone is null then
      delete from public.members where cid = g.cid and mid = me; update public.members set mid = me where cid = g.cid and mid = old;
    else                                                     -- in it as both: keep the account's place, from the earlier day
      delete from public.members where cid = g.cid and mid = old;
      if a.gone is null and g.gone is null then update public.members set joined = least(a.joined, g.joined) where cid = g.cid and mid = me; end if;
    end if;
    -- Still one check-in a day, and one vote in each trial.
    delete from public.entries e using public.challenges c where c.id = e.cid and c.kind = 'check' and e.cid = g.cid and e.mid = old
      and exists (select 1 from public.entries x where x.cid = e.cid and x.mid = me and x.date = e.date);
    delete from public.votes v where v.cid = g.cid and v.mid = old and exists (select 1 from public.votes x where x.eid = v.eid and x.mid = me);
    update public.entries set mid = me where cid = g.cid and mid = old;
    update public.votes set mid = me where cid = g.cid and mid = old;
    update public.messages set mid = me where cid = g.cid and mid = old;
    update public.trials set by0 = me where cid = g.cid and by0 = old;
    update public.challenges set by = me where id = g.cid and by = old;
  end loop;
  update public.requests r set mid = me where r.mid = old and not exists (select 1 from public.requests x where x.cid = r.cid and x.mid = me)
    and not exists (select 1 from public.members m where m.cid = r.cid and m.mid = me and (m.gone is null or m.out = 'banned'));
  insert into public.accounts (id, name, pic, created) select me, x.name, x.pic, x.created from public.accounts x where x.id = old on conflict (id) do nothing;
  insert into public.prefs (id, look) select me, x.look from public.prefs x where x.id = old on conflict (id) do nothing;
  insert into private.moved (guest, account) values (old, me);
  delete from private.lookups where mid = old;
  delete from auth.users where id = old;
end $$;

-- Whose picture it is now.
create function private.picture_of(path text) returns uuid language sql stable security definer set search_path = '' as
$$ select coalesce((select m.account from private.moved m where m.guest = private.owner_of(path)), private.owner_of(path)) $$;
alter policy "delete my own pictures" on storage.objects using (bucket_id = 'pics' and private.picture_of(name) = (select auth.uid()));
alter policy "see pictures from my challenges" on storage.objects using (bucket_id = 'pics' and private.can_see(private.picture_of(name)));

-- As before, but not for people who deleted their account: their picture files can't be reached any more.
create or replace function private.can_see(p uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select p = auth.uid()
     or exists (select 1 from public.members a join public.members b on b.cid = a.cid where a.mid = auth.uid() and a.gone is null and b.mid = p and not b.deleted)
     or exists (select 1 from public.requests r where r.mid = p and private.lead(r.cid) = auth.uid()) $$;

-- As before, and also lets go of pictures that came from a guest.
create or replace function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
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
  update public.challenges set pic = '' where pic <> '' and private.picture_of(pic) = me;
  update public.entries set photo = '' where mid = me;  -- photos are deleted with the account
  delete from private.lookups where mid = me;
  delete from private.moved where account = me;
  delete from auth.users where id = me;                 -- takes the account, settings and requests with it
end $$;

revoke execute on function public.start_move(), public.finish_move(text) from public, anon;
revoke execute on function private.is_guest(uuid), private.picture_of(text) from public, anon, authenticated;
grant execute on function public.start_move(), public.finish_move(text) to authenticated;
grant execute on function private.picture_of(text) to authenticated;
