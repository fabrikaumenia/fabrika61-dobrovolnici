-- Hra „Hadík 61“: výsledky hier, rebríčky (tento mesiac / celkovo), Hráč mesiaca
-- a upozornenie, keď ťa niekto predbehne v rebríčku (top 10, najviac raz za 6 hodín).
-- Hrať môžu všetci dobrovoľníci (aj „Bývalý“). Upozornenia „Bývalým“ neodíde nič (filtruje send-push).

alter table public.volunteers add column if not exists game_push boolean not null default true;

create table if not exists public.game_scores (
  id bigserial primary key,
  volunteer_id uuid not null references public.volunteers(id) on delete cascade,
  score int not null check (score between 0 and 100000),
  seconds int not null check (seconds between 1 and 7200),
  created_at timestamptz not null default now()
);
create index if not exists game_scores_vol on public.game_scores(volunteer_id, created_at desc);
create index if not exists game_scores_time on public.game_scores(created_at);
alter table public.game_scores enable row level security;
-- priamo do tabuľky nikto nepíše ani nečíta – len cez funkcie nižšie
revoke all on public.game_scores from anon, authenticated;

create table if not exists private.game_notified (volunteer_id uuid primary key, at timestamptz not null);

-- Uloženie výsledku. Jednoduchá kontrola proti podvádzaniu:
--  * body musia zodpovedať dĺžke hry (najviac ~30 bodov za sekundu),
--  * hry sa nemôžu prekrývať (od poslednej uloženej hry musí ubehnúť aspoň toľko času, koľko trvala táto).
create or replace function public.game_submit(p_score int, p_seconds int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_volunteer_id();
  prev int;
  victims uuid[];
  who text;
  secret text;
begin
  if me is null then raise exception 'Na túto akciu nemáš oprávnenie.' using errcode = '42501'; end if;
  if p_score is null or p_seconds is null or p_score < 0 or p_seconds < 1 or p_seconds > 7200
     or p_score > p_seconds * 30 + 200 then
    raise exception 'Neplatné skóre.';
  end if;
  if exists (select 1 from public.game_scores where volunteer_id = me
             and created_at > now() - make_interval(secs => greatest(p_seconds - 5, 0))) then
    raise exception 'Neplatné skóre.';
  end if;

  select max(score) into prev from public.game_scores where volunteer_id = me;

  -- koho tento výsledok predbehol (len hráči v top 10, ktorí boli doteraz pred mnou alebo so mnou)
  if p_score > coalesce(prev, 0) then
    with b as (select volunteer_id, max(score) best from public.game_scores group by volunteer_id)
    select array_agg(b.volunteer_id) into victims
    from b join public.volunteers v on v.id = b.volunteer_id
    left join private.game_notified n on n.volunteer_id = b.volunteer_id
    where b.volunteer_id <> me and b.best > 0 and b.best < p_score and b.best >= coalesce(prev, 0)
      and v.game_push
      and (select count(*) from b b2 where b2.best > b.best) < 10
      and (n.at is null or n.at < now() - interval '6 hours');
  end if;

  if p_score > 0 then
    insert into public.game_scores(volunteer_id, score, seconds) values (me, p_score, p_seconds);
  end if;

  if coalesce(array_length(victims, 1), 0) > 0 then
    begin
      insert into private.game_notified(volunteer_id, at) select unnest(victims), now()
        on conflict (volunteer_id) do update set at = excluded.at;
      secret := (select value from private.app_config where key = 'cron_secret');
      who := (select btrim(first_name || ' ' || last_name) from public.volunteers where id = me);
      if secret is not null then
        perform net.http_post(
          url := 'https://yvjqasfknlzquvoqcwni.supabase.co/functions/v1/send-push',
          headers := jsonb_build_object('Content-Type', 'application/json',
            'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl2anFhc2Zrbmx6cXV2b3Fjd25pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2NzIzNzIsImV4cCI6MjExMTI0ODM3Mn0.tuVMiw0UsEpkkqxZsOlexfUdzwFGXX-t-rrcoh0SItk',
            'x-cron-secret', secret),
          body := jsonb_build_object('title', 'Hadík 61: predbehli ťa!',
            'body', who || ' má ' || p_score || ' bodov. Získaš svoje miesto späť?',
            'link', './#hra', 'to', to_jsonb(victims), 'kind', 'game'));
      end if;
    exception when others then
      null; -- upozornenie nesmie zablokovať uloženie výsledku
    end;
  end if;

  return jsonb_build_object('prev', prev, 'best', greatest(coalesce(prev, 0), p_score), 'record', p_score > coalesce(prev, 0));
end $$;
revoke all on function public.game_submit(int, int) from public, anon;
grant execute on function public.game_submit(int, int) to authenticated;

-- Rebríček: najlepší výsledok každého hráča celkovo, tento mesiac a minulý mesiac (pre Hráča mesiaca).
create or replace function public.game_board()
returns table (volunteer_id uuid, first_name text, last_name text, nick text, photo_url text,
               best_all int, best_month int, best_prev int, games int)
language sql stable security definer set search_path = public as $$
  with m as (select date_trunc('month', now() at time zone 'Europe/Bratislava') at time zone 'Europe/Bratislava' as cur,
                    date_trunc('month', (now() at time zone 'Europe/Bratislava') - interval '1 month') at time zone 'Europe/Bratislava' as prv)
  select v.id, v.first_name, v.last_name, v.nick, v.photo_url,
         max(g.score),
         max(g.score) filter (where g.created_at >= m.cur),
         max(g.score) filter (where g.created_at >= m.prv and g.created_at < m.cur),
         count(*)::int
  from public.game_scores g
  join public.volunteers v on v.id = g.volunteer_id
  cross join m
  where auth.uid() is not null
  group by v.id, v.first_name, v.last_name, v.nick, v.photo_url
  order by 6 desc
$$;
revoke all on function public.game_board() from public, anon;
grant execute on function public.game_board() to authenticated;
