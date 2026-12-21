-- 017: push upozornenia adminom (nový komentár, nová reakcia) majú odkaz priamo na novinku/termín.
-- Ťuknutie na upozornenie otvorí aplikáciu na danom mieste (#novinka=ID, #termin=ID).

create or replace function public.notify_admins_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  secret text := (select value from private.app_config where key = 'cron_secret');
  admins uuid[] := array(select id from public.volunteers where role = 'admin' and id <> new.volunteer_id);
  who text := (select btrim(first_name || ' ' || last_name) from public.volunteers where id = new.volunteer_id);
  what text := coalesce((select title from public.news where id = new.news_id), (select title from public.terms where id = new.term_id), '');
  lnk text := case when new.news_id is not null then './#novinka=' || new.news_id else './#termin=' || new.term_id end;
begin
  if secret is null or coalesce(array_length(admins, 1), 0) = 0 then return new; end if;
  perform net.http_post(
    url := 'https://yvjqasfknlzquvoqcwni.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl2anFhc2Zrbmx6cXV2b3Fjd25pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2NzIzNzIsImV4cCI6MjExMTI0ODM3Mn0.tuVMiw0UsEpkkqxZsOlexfUdzwFGXX-t-rrcoh0SItk',
      'x-cron-secret', secret),
    body := jsonb_build_object('title', 'Nový komentár: ' || what, 'body', who || ': ' || left(new.body, 120),
      'to', to_jsonb(admins), 'kind', 'comment', 'link', lnk));
  return new;
exception when others then
  return new;
end $$;
revoke all on function public.notify_admins_comment() from public, anon, authenticated;

create or replace function public.notify_admins_reaction() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  secret text := (select value from private.app_config where key = 'cron_secret');
  admins uuid[] := array(select id from public.volunteers where role = 'admin' and id <> new.volunteer_id);
  who text := (select btrim(first_name || ' ' || last_name) from public.volunteers where id = new.volunteer_id);
  what text := coalesce((select title from public.news where id = new.news_id), '');
  fresh int;
begin
  insert into private.reaction_notified(news_id, volunteer_id) values (new.news_id, new.volunteer_id) on conflict do nothing;
  get diagnostics fresh = row_count;
  if fresh = 0 or secret is null or coalesce(array_length(admins, 1), 0) = 0 then return new; end if;
  perform net.http_post(
    url := 'https://yvjqasfknlzquvoqcwni.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl2anFhc2Zrbmx6cXV2b3Fjd25pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2NzIzNzIsImV4cCI6MjExMTI0ODM3Mn0.tuVMiw0UsEpkkqxZsOlexfUdzwFGXX-t-rrcoh0SItk',
      'x-cron-secret', secret),
    body := jsonb_build_object('title', 'Nová reakcia ' || new.emoji, 'body', who || ' reaguje na: ' || what,
      'to', to_jsonb(admins), 'kind', 'reaction', 'link', './#novinka=' || new.news_id));
  return new;
exception when others then
  return new;
end $$;
revoke all on function public.notify_admins_reaction() from public, anon, authenticated;
