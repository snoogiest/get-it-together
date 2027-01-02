-- Each person's accent colour and background. Empty means the original ones. The app decides which names exist and
-- shows the original for any it doesn't know, so new designs need no change here.
alter table public.prefs add column accent text not null default '' check (accent ~ '^[a-z]{0,20}$'), add column back text not null default '' check (back ~ '^[a-z]{0,20}$');

create function public.save_style(accent text, back text) returns void language sql security definer set search_path = '' as
$$ insert into public.prefs as p (id, accent, back) values (private.me(), save_style.accent, save_style.back) on conflict (id) do update set accent = excluded.accent, back = excluded.back $$;
revoke execute on function public.save_style(text, text) from public, anon;
grant execute on function public.save_style(text, text) to authenticated;

-- As before, and a guest who signs in also keeps their colours.
create or replace function private.on_moved() returns trigger language plpgsql security definer set search_path = '' as $$ begin
  update private.devices set mid = new.account where mid = new.guest;
  insert into public.mutes (cid, mid, until) select cid, new.account, until from public.mutes where mid = new.guest on conflict do nothing;
  update public.prefs p set off = g.off, remind = g.remind, tz = g.tz from public.prefs g where g.id = new.guest and p.id = new.account and p.off = '{}' and p.remind = 18 and p.tz = 'UTC';
  update public.prefs p set accent = g.accent, back = g.back from public.prefs g where g.id = new.guest and p.id = new.account and p.accent = '' and p.back = '';
  return null; exception when others then raise warning 'notification: %', sqlerrm; return null; end $$;
