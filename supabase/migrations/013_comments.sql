-- Komentáre pod novinkami, šichtami a podujatiami.
-- Vidia ich všetci prihlásení, píše dobrovoľník za seba, zmazať môže autor alebo admin.
-- Pri novom komentári dostanú admini push upozornenie (cez Edge Function send-push).

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  news_id uuid references public.news(id) on delete cascade,
  term_id uuid references public.terms(id) on delete cascade,
  volunteer_id uuid not null references public.volunteers(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  check ((news_id is null) <> (term_id is null))
);
create index if not exists comments_news on public.comments(news_id);
create index if not exists comments_term on public.comments(term_id);

alter table public.comments enable row level security;
drop policy if exists comments_read on public.comments;
drop policy if exists comments_insert on public.comments;
drop policy if exists comments_delete on public.comments;
create policy comments_read on public.comments for select to authenticated using (true);
create policy comments_insert on public.comments for insert to authenticated with check (
  volunteer_id = public.my_volunteer_id()
  and exists (select 1 from public.volunteers v where v.id = volunteer_id and v.status <> 'Bývalý')
);
create policy comments_delete on public.comments for delete to authenticated using (
  volunteer_id = public.my_volunteer_id() or public.is_admin()
);

-- Komentáre aj s menom a fotkou autora (dobrovoľníci inak nevidia cudzie profily).
create or replace function public.comments_feed()
returns table (id uuid, news_id uuid, term_id uuid, volunteer_id uuid, body text, created_at timestamptz,
               first_name text, last_name text, nick text, photo_url text)
language sql stable security definer set search_path = public as $$
  select c.id, c.news_id, c.term_id, c.volunteer_id, c.body, c.created_at, v.first_name, v.last_name, v.nick, v.photo_url
  from public.comments c join public.volunteers v on v.id = c.volunteer_id
  where auth.uid() is not null
  order by c.created_at
$$;
revoke all on function public.comments_feed() from public, anon;
grant execute on function public.comments_feed() to authenticated;

-- Súkromné nastavenia (nečitateľné z aplikácie). Tajný kľúč pre send-push sa prevezme
-- z existujúcej plánovanej úlohy, aby nebol v repozitári.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.app_config (key text primary key, value text not null);
insert into private.app_config(key, value)
  select 'cron_secret', substring(command from $re$'x-cron-secret'\s*,\s*'([^']+)'$re$)
  from cron.job where jobname = 'pripomienky-den-vopred'
on conflict (key) do update set value = excluded.value;

create or replace function public.notify_admins_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  secret text := (select value from private.app_config where key = 'cron_secret');
  admins uuid[] := array(select id from public.volunteers where role = 'admin' and id <> new.volunteer_id);
  who text := (select btrim(first_name || ' ' || last_name) from public.volunteers where id = new.volunteer_id);
  what text := coalesce((select title from public.news where id = new.news_id), (select title from public.terms where id = new.term_id), '');
begin
  if secret is null or coalesce(array_length(admins, 1), 0) = 0 then return new; end if;
  perform net.http_post(
    url := 'https://yvjqasfknlzquvoqcwni.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl2anFhc2Zrbmx6cXV2b3Fjd25pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2NzIzNzIsImV4cCI6MjExMTI0ODM3Mn0.tuVMiw0UsEpkkqxZsOlexfUdzwFGXX-t-rrcoh0SItk',
      'x-cron-secret', secret),
    body := jsonb_build_object('title', 'Nový komentár: ' || what, 'body', who || ': ' || left(new.body, 120),
      'to', to_jsonb(admins), 'kind', 'comment'));
  return new;
exception when others then
  return new; -- upozornenie nesmie zablokovať uloženie komentára
end $$;
revoke all on function public.notify_admins_comment() from public, anon, authenticated;

drop trigger if exists comments_notify on public.comments;
create trigger comments_notify after insert on public.comments for each row execute function public.notify_admins_comment();
