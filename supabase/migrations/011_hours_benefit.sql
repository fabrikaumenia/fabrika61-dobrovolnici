-- 011: hodiny pri termínoch a účastiach, označenie termínov „do benefitov“
-- terms.benefit  = účasť sa započítava do úrovní a benefitov (predvolene áno, ako doteraz).
--                  Nebenefitované termíny sa rátajú do štatistík, celkového počtu aj Dobrovoľníka mesiaca.
-- terms.hours    = koľko hodín sa za termín zapíše každému potvrdenému účastníkovi.
-- participations.hours = úprava pri konkrétnom človeku (napr. odišiel skôr); pri ručne pridanej účasti jediný údaj.

alter table public.terms add column if not exists benefit boolean not null default true;
alter table public.terms add column if not exists hours numeric(5,2) check (hours is null or (hours >= 0 and hours <= 48));
alter table public.participations add column if not exists hours numeric(5,2) check (hours is null or (hours >= 0 and hours <= 48));

-- doplnenie hodín pri existujúcich termínoch z času, napr. „9:00 – 13:00“ → 4
-- (cez polnoc, napr. „19:00 – 2:00“ → 7)
update public.terms t set hours = round(((((x.m[3]::int * 60 + x.m[4]::int) - (x.m[1]::int * 60 + x.m[2]::int)) + 1440) % 1440) / 60.0, 2)
from (select id, regexp_match(time_label, '(\d{1,2})[:.](\d{2})\D+(\d{1,2})[:.](\d{2})') m from public.terms) x
where x.id = t.id and t.hours is null and x.m is not null
  and (x.m[3]::int * 60 + x.m[4]::int) <> (x.m[1]::int * 60 + x.m[2]::int);

-- úroveň a benefity: len benefitované termíny (ručne pridaná účasť bez termínu sa ráta)
create or replace function public.year_count(p_vol uuid)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int
  from public.participations p left join public.terms t on t.id = p.term_id
  where p.volunteer_id = p_vol and p.status = 'confirmed'
    and coalesce(t.benefit, true)
    and extract(year from coalesce(t.date, p.date)) = extract(year from public.local_today())
$$;

-- dobrovoľník sa pri prihlásení nemôže sám zapísať hodiny
drop policy if exists part_rsvp on public.participations;
create policy part_rsvp on public.participations for insert to authenticated with check (
  public.is_admin() or (
    volunteer_id = public.my_volunteer_id() and status = 'rsvp' and source = 'app' and term_id is not null and hours is null
    and exists (select 1 from public.terms t where t.id = term_id and t.date >= public.local_today())
  )
);
