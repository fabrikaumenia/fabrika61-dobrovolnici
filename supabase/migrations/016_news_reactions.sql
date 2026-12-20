-- 016: reakcie (emoji) na novinky.
-- Reagovať môže každý prihlásený dobrovoľník (aj „Bývalý“), jedna reakcia na človeka a novinku
-- (nová nahradí predošlú). Kto reagoval, vidia všetci prihlásení cez reactions_feed.
-- Admini dostanú push pri prvej reakcii človeka na danú novinku (zmena emoji ani opätovné
-- pridanie po zrušení už upozornenie nepošle).

create table if not exists public.news_reactions (
  news_id uuid not null references public.news(id) on delete cascade,
  volunteer_id uuid not null references public.volunteers(id) on delete cascade,
  emoji text not null check (emoji in ('❤️','👍','😂','😮','🎉','👏','😢','🙏','💪','🔥')),
  created_at timestamptz not null default now(),
  primary key (news_id, volunteer_id)
);

alter table public.news_reactions enable row level security;
drop policy if exists reactions_read on public.news_reactions;
drop policy if exists reactions_insert on public.news_reactions;
drop policy if exists reactions_update on public.news_reactions;
drop policy if exists reactions_delete on public.news_reactions;
create policy reactions_read on public.news_reactions for select to authenticated using (true);
create policy reactions_insert on public.news_reactions for insert to authenticated with check (volunteer_id = public.my_volunteer_id());
create policy reactions_update on public.news_reactions for update to authenticated
  using (volunteer_id = public.my_volunteer_id()) with check (volunteer_id = public.my_volunteer_id());
create policy reactions_delete on public.news_reactions for delete to authenticated using (volunteer_id = public.my_volunteer_id() or public.is_admin());
grant select, insert, update, delete on public.news_reactions to authenticated;

-- reakcie aj s menom (dobrovoľníci inak nevidia cudzie profily)
create or replace function public.reactions_feed()
returns table (news_id uuid, volunteer_id uuid, emoji text, created_at timestamptz, first_name text, last_name text, nick text)
language sql stable security definer set search_path = public as $$
  select r.news_id, r.volunteer_id, r.emoji, r.created_at, v.first_name, v.last_name, v.nick
  from public.news_reactions r join public.volunteers v on v.id = r.volunteer_id
  where auth.uid() is not null
  order by r.created_at
$$;
revoke all on function public.reactions_feed() from public, anon;
grant execute on function public.reactions_feed() to authenticated;

-- push adminom: len pri prvej reakcii človeka na novinku
create table if not exists private.reaction_notified (
  news_id uuid not null, volunteer_id uuid not null, primary key (news_id, volunteer_id)
);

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
      'to', to_jsonb(admins), 'kind', 'reaction'));
  return new;
exception when others then
  return new; -- upozornenie nesmie zablokovať uloženie reakcie
end $$;
revoke all on function public.notify_admins_reaction() from public, anon, authenticated;

drop trigger if exists reactions_notify on public.news_reactions;
create trigger reactions_notify after insert on public.news_reactions for each row execute function public.notify_admins_reaction();
