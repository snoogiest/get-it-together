-- The same rules, asked once per question instead of once per row, and two indexes for quicker deletes.
alter policy "my own" on public.prefs using (id = (select auth.uid()));
alter policy "members, and my own" on public.members using (mid = (select auth.uid()) or private.is_in(cid));
alter policy "mine, or for a challenge I run" on public.requests using (mid = (select auth.uid()) or private.lead(cid) = (select auth.uid()));
create index messages_eid on public.messages (eid);
create index requests_mid on public.requests (mid);
