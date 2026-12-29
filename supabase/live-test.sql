-- Tests the main rules on the real server. Paste it into Supabase's SQL editor. It always ends in an "error" that lists the
-- results, which is what undoes everything it did: nothing is kept.
do $$ declare
  mike uuid := gen_random_uuid(); ana uuid := gen_random_uuid(); leo uuid := gen_random_uuid(); zed uuid := gen_random_uuid();
  acc uuid := gen_random_uuid(); secret text;
  c uuid; code text; e uuid; n int; r text := ''; p uuid; t text;
  opts jsonb := jsonb_build_object('title', 'Live test', 'kind', 'money', 'start', current_date - 5, 'end', current_date + 100, 'goal', 100);
begin
  foreach p in array array[mike, ana, leo, zed] loop insert into auth.users (id, aud, role, is_anonymous) values (p, 'authenticated', 'authenticated', true); end loop;
  insert into auth.users (id, aud, role, is_anonymous) values (acc, 'authenticated', 'authenticated', false);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', mike, 'role', 'authenticated')::text, true);
  c := public.create_challenge(opts, 'Mike', 'America/New_York'); select ch.code into code from public.challenges ch where id = c;
  r := r || case when auth.uid() = mike and code ~ '^[A-Z2-9]{6}$' then 'ok' else 'FAIL' end || ' create a challenge' || E'\n';
  foreach p in array array[ana, leo] loop
    perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
    r := r || case when public.ask_to_join(code, case when p = ana then 'Ana' else 'Leo' end) = 'waiting' then 'ok' else 'FAIL' end || ' ask to join' || E'\n';
    select count(*) into n from public.challenges; r := r || case when n = 0 then 'ok' else 'FAIL' end || ' waiting people see no challenge' || E'\n';
    begin perform public.answer_request(c, p, true); r := r || E'FAIL approved themselves\n'; exception when others then r := r || E'ok nobody approves themselves\n'; end;
    perform set_config('request.jwt.claims', json_build_object('sub', mike, 'role', 'authenticated')::text, true); perform public.answer_request(c, p, true);
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);
  e := public.post_entry(c, 50, 'Design'); perform public.save_account('Ana', ana || '/profile-pic'); perform public.save_look('dark');
  insert into storage.objects (bucket_id, name) values ('pics', ana || '/profile-pic');
  begin insert into storage.objects (bucket_id, name) values ('pics', leo || '/profile-pic'); r := r || E'FAIL wrote in another folder\n'; exception when insufficient_privilege then r := r || E'ok pictures go only in your own folder\n'; end;
  foreach t in array array['accounts','prefs','challenges','members','requests','entries','trials','votes','messages'] loop
    begin execute format('delete from public.%I', t); r := r || 'FAIL direct change to ' || t || E'\n'; exception when insufficient_privilege then r := r || 'ok no direct change to ' || t || E'\n'; end;
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', leo, 'role', 'authenticated')::text, true);
  perform public.object_to(e, 'Prove it'); perform public.send_message(c, 'Hello');
  select count(*) into n from storage.objects where bucket_id = 'pics'; r := r || case when n = 1 then 'ok' else 'FAIL' end || ' members see each other''s pictures' || E'\n';
  select count(*) into n from public.prefs; r := r || case when n = 0 then 'ok' else 'FAIL' end || ' settings are private' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', zed, 'role', 'authenticated')::text, true);
  foreach t in array array['public.accounts','public.challenges','public.members','public.requests','public.entries','public.trials','public.votes','public.messages','storage.objects'] loop
    execute 'select count(*) from ' || t into n; r := r || case when n = 0 then 'ok' else 'FAIL' end || ' outsiders see nothing in ' || t || E'\n';
  end loop;
  begin perform public.post_entry(c, 5); r := r || E'FAIL outsider posted\n'; exception when others then r := r || E'ok outsiders cannot post\n'; end;
  begin perform private.depart(c, ana, 'banned'); r := r || E'FAIL inner function open\n'; exception when insufficient_privilege then r := r || E'ok inner functions are closed\n'; end;
  perform set_config('request.jwt.claims', json_build_object('sub', mike, 'role', 'authenticated')::text, true); perform public.remove_member(c, leo, true);
  perform set_config('request.jwt.claims', json_build_object('sub', leo, 'role', 'authenticated')::text, true);
  select count(*) into n from public.entries; r := r || case when n = 0 and public.ask_to_join(code, 'Leo') = 'banned' then 'ok' else 'FAIL' end || ' banned people see nothing and stay out' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true); perform public.delete_account();
  perform set_config('request.jwt.claims', json_build_object('sub', mike, 'role', 'authenticated')::text, true);
  select count(*) into n from public.members m join public.entries x on x.mid = m.mid where m.mid = ana and m.name = 'Deleted user' and x.amount = 50;
  r := r || case when n = 1 then 'ok' else 'FAIL' end || ' a deleted account leaves its scores' || E'\n';
  secret := public.start_move();
  perform set_config('request.jwt.claims', json_build_object('sub', leo, 'role', 'authenticated')::text, true);
  begin perform public.finish_move(secret); r := r || E'FAIL a guest took another guest\n'; exception when others then r := r || E'ok guests cannot take other guests\n'; end;
  perform set_config('request.jwt.claims', json_build_object('sub', acc, 'role', 'authenticated')::text, true);
  begin perform public.finish_move('made up'); r := r || E'FAIL a made-up secret worked\n'; exception when others then r := r || E'ok a made-up secret does nothing\n'; end;
  perform public.finish_move(secret);
  select count(*) into n from public.challenges where by = acc; r := r || case when n = 1 then 'ok' else 'FAIL' end || ' signing in brings the guest''s challenges' || E'\n';
  begin perform public.finish_move(secret); r := r || E'FAIL a secret worked twice\n'; exception when others then r := r || E'ok a secret works once\n'; end;
  set local role anon; perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin perform 1 from public.challenges; r := r || E'FAIL no session can read\n'; exception when insufficient_privilege then r := r || E'ok no session reads nothing\n'; end;
  begin perform public.find_challenge(code); r := r || E'FAIL no session can call\n'; exception when insufficient_privilege then r := r || E'ok no session calls nothing\n'; end;
  raise exception E'RESULTS (nothing was kept)\n%', r;
end $$;
