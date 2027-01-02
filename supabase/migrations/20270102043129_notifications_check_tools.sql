-- Web requests and a clock inside the database, for notifications. Only on the real server.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') and exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_net; create extension if not exists pg_cron with schema pg_catalog;
  end if;
end $$;
