-- 009: prevencia duplicitných profilov (už nasadené v databáze 27. 11. 2026)
-- 1) Registrácia sa pripojí k existujúcemu profilu podľa e-mailu, alebo (ak e-mail nesedí)
--    podľa telefónneho čísla – ale len keď sa číslo zhoduje s práve jedným nepripojeným profilom.
-- 2) Admin môže zlúčiť dva profily (admin_merge_volunteers).

create or replace function public.norm_phone(p text) returns text
language sql immutable as $$
  select case when length(regexp_replace(coalesce(p, ''), '\D', '', 'g')) >= 9
    then right(regexp_replace(p, '\D', '', 'g'), 9) end
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  vid uuid;
  ph text := public.norm_phone(m->>'phone');
  old_email text;
  how text := 'e-mailu';
begin
  if exists (select 1 from public.volunteers where user_id = new.id) then
    return new;
  end if;

  select id into vid from public.volunteers where lower(email) = lower(new.email) and user_id is null limit 1;
  if vid is null and ph is not null
     and (select count(*) from public.volunteers where user_id is null and public.norm_phone(phone) = ph) = 1 then
    select id into vid from public.volunteers where user_id is null and public.norm_phone(phone) = ph;
    how := 'telefónu';
  end if;

  if vid is not null then
    select email into old_email from public.volunteers where id = vid;
    -- existujúci profil doplníme/aktualizujeme údajmi z registrácie (prázdne polia nič neprepíšu)
    update public.volunteers v set
      user_id = new.id,
      email = lower(new.email),
      first_name = coalesce(nullif(m->>'first_name', ''), v.first_name),
      last_name = coalesce(nullif(m->>'last_name', ''), v.last_name),
      nick = coalesce(nullif(m->>'nick', ''), v.nick),
      birthday = coalesce(nullif(m->>'birthday', ''), v.birthday),
      city = coalesce(nullif(m->>'city', ''), v.city),
      phone = coalesce(nullif(m->>'phone', ''), v.phone),
      age_group = coalesce(nullif(m->>'age_group', ''), v.age_group),
      avail_days = case when cardinality(public.jarr(m->'avail_days')) > 0 then public.jarr(m->'avail_days') else v.avail_days end,
      avail_days_other = coalesce(nullif(m->>'avail_days_other', ''), v.avail_days_other),
      day_parts = case when cardinality(public.jarr(m->'day_parts')) > 0 then public.jarr(m->'day_parts') else v.day_parts end,
      day_parts_other = coalesce(nullif(m->>'day_parts_other', ''), v.day_parts_other),
      contact_freq = case when cardinality(public.jarr(m->'contact_freq')) > 0 then public.jarr(m->'contact_freq') else v.contact_freq end,
      contact_freq_other = coalesce(nullif(m->>'contact_freq_other', ''), v.contact_freq_other),
      channels = case when cardinality(public.jarr(m->'channels')) > 0 then public.jarr(m->'channels') else v.channels end,
      channels_other = coalesce(nullif(m->>'channels_other', ''), v.channels_other),
      social_link = coalesce(nullif(m->>'social_link', ''), v.social_link),
      help_forms = case when cardinality(public.jarr(m->'help_forms')) > 0 then public.jarr(m->'help_forms') else v.help_forms end,
      help_other = coalesce(nullif(m->>'help_other', ''), v.help_other),
      hobbies = case when cardinality(public.jarr(m->'hobbies')) > 0 then public.jarr(m->'hobbies') else v.hobbies end,
      hobbies_other = coalesce(nullif(m->>'hobbies_other', ''), v.hobbies_other),
      benefit_ideas = coalesce(nullif(m->>'benefit_ideas', ''), v.benefit_ideas),
      sources = case when cardinality(public.jarr(m->'sources')) > 0 then public.jarr(m->'sources') else v.sources end,
      sources_other = coalesce(nullif(m->>'sources_other', ''), v.sources_other),
      photo_consent = case when m ? 'photo_consent' then coalesce((m->>'photo_consent')::boolean, v.photo_consent) else v.photo_consent end,
      gdpr_consent_at = case when coalesce((m->>'gdpr')::boolean, false) then now() else v.gdpr_consent_at end
    where v.id = vid;

    if old_email is not null and lower(old_email) <> lower(new.email) then
      insert into public.volunteer_admin (volunteer_id, notes, updated_at)
      values (vid, 'Registrácia ' || to_char(now() at time zone 'Europe/Bratislava', 'DD. MM. YYYY') || ' pripojená k existujúcemu profilu podľa ' || how || '. Pôvodný e-mail: ' || old_email, now())
      on conflict (volunteer_id) do update
        set notes = coalesce(nullif(public.volunteer_admin.notes, '') || E'\n', '') || excluded.notes, updated_at = now();
    end if;
    return new;
  end if;

  insert into public.volunteers (
    user_id, email, first_name, last_name, nick, birthday, city, phone, age_group,
    avail_days, avail_days_other, day_parts, day_parts_other, contact_freq, contact_freq_other,
    channels, channels_other, social_link, help_forms, help_other, hobbies, hobbies_other,
    benefit_ideas, sources, sources_other, photo_consent, gdpr_consent_at, origin
  ) values (
    new.id, lower(new.email),
    coalesce(nullif(m->>'first_name', ''), split_part(new.email, '@', 1)),
    coalesce(m->>'last_name', ''), m->>'nick', m->>'birthday', m->>'city', m->>'phone', m->>'age_group',
    public.jarr(m->'avail_days'), m->>'avail_days_other', public.jarr(m->'day_parts'), m->>'day_parts_other',
    public.jarr(m->'contact_freq'), m->>'contact_freq_other', public.jarr(m->'channels'), m->>'channels_other',
    m->>'social_link', public.jarr(m->'help_forms'), m->>'help_other', public.jarr(m->'hobbies'), m->>'hobbies_other',
    m->>'benefit_ideas', public.jarr(m->'sources'), m->>'sources_other',
    coalesce((m->>'photo_consent')::boolean, false),
    case when coalesce((m->>'gdpr')::boolean, false) then now() end,
    'Aplikácia'
  );
  return new;
end $$;

-- Zlúčenie: p_drop sa zlúči do p_keep a zmaže sa.
create or replace function public.admin_merge_volunteers(p_keep uuid, p_drop uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  k public.volunteers%rowtype;
  d public.volunteers%rowtype;
  dn text; dt text[];
begin
  if not public.is_admin() then raise exception 'Len pre administrátorov.' using errcode = '42501'; end if;
  if p_keep = p_drop then raise exception 'Vyber dva rôzne profily.'; end if;
  select * into k from public.volunteers where id = p_keep;
  select * into d from public.volunteers where id = p_drop;
  if k.id is null or d.id is null then raise exception 'Profil sa nenašiel.'; end if;
  if k.user_id is not null and d.user_id is not null then
    raise exception 'Oba profily majú vlastné prihlásenie. Takéto profily sa nedajú zlúčiť automaticky.';
  end if;

  -- účasti: pri rovnakom termíne ostane lepší stav (potvrdená má prednosť)
  update public.participations pk set status = pd.status, source = pd.source, decided_at = pd.decided_at
    from public.participations pd
    where pk.volunteer_id = p_keep and pd.volunteer_id = p_drop and pk.term_id = pd.term_id
      and pd.status = 'confirmed' and pk.status <> 'confirmed';
  delete from public.participations pd using public.participations pk
    where pd.volunteer_id = p_drop and pk.volunteer_id = p_keep and pk.term_id = pd.term_id;
  delete from public.participations p using public.terms t
    where p.volunteer_id = p_drop and p.term_id = t.id and p.status = 'cancelled' and t.date > public.local_today();
  update public.participations set volunteer_id = p_keep where volunteer_id = p_drop;

  update public.benefit_uses set volunteer_id = p_keep where volunteer_id = p_drop;
  delete from public.voucher_attempts a using public.voucher_attempts b
    where a.volunteer_id = p_drop and b.volunteer_id = p_keep and a.benefit_id = b.benefit_id;
  update public.voucher_attempts set volunteer_id = p_keep where volunteer_id = p_drop;
  update public.push_subscriptions set volunteer_id = p_keep where volunteer_id = p_drop;
  update public.terms set created_by = p_keep where created_by = p_drop;
  update public.news set created_by = p_keep where created_by = p_drop;

  select notes, tags into dn, dt from public.volunteer_admin where volunteer_id = p_drop;
  insert into public.volunteer_admin (volunteer_id, tags, notes, updated_at)
  values (p_keep, coalesce(dt, '{}'),
    concat_ws(E'\n', nullif(dn, ''), 'Zlúčené ' || to_char(now() at time zone 'Europe/Bratislava', 'DD. MM. YYYY') || ' s profilom ' || d.first_name || ' ' || d.last_name || ' (' || coalesce(d.email, 'bez e-mailu') || ', kód ' || d.code || ').'), now())
  on conflict (volunteer_id) do update set
    tags = (select array(select distinct x from unnest(coalesce(public.volunteer_admin.tags, '{}') || coalesce(excluded.tags, '{}')) x)),
    notes = concat_ws(E'\n', nullif(public.volunteer_admin.notes, ''), excluded.notes),
    updated_at = now();

  delete from public.volunteers where id = p_drop;   -- uvoľní e-mail, kód a prihlásenie

  update public.volunteers v set
    user_id = coalesce(k.user_id, d.user_id),
    email = case when k.user_id is null and d.user_id is not null then d.email else coalesce(nullif(k.email, ''), d.email) end,
    nick = coalesce(nullif(k.nick, ''), d.nick),
    birthday = coalesce(nullif(k.birthday, ''), d.birthday),
    city = coalesce(nullif(k.city, ''), d.city),
    phone = coalesce(nullif(k.phone, ''), d.phone),
    age_group = coalesce(nullif(k.age_group, ''), d.age_group),
    avail_days = case when cardinality(k.avail_days) > 0 then k.avail_days else d.avail_days end,
    avail_days_other = coalesce(nullif(k.avail_days_other, ''), d.avail_days_other),
    day_parts = case when cardinality(k.day_parts) > 0 then k.day_parts else d.day_parts end,
    day_parts_other = coalesce(nullif(k.day_parts_other, ''), d.day_parts_other),
    contact_freq = case when cardinality(k.contact_freq) > 0 then k.contact_freq else d.contact_freq end,
    contact_freq_other = coalesce(nullif(k.contact_freq_other, ''), d.contact_freq_other),
    channels = case when cardinality(k.channels) > 0 then k.channels else d.channels end,
    channels_other = coalesce(nullif(k.channels_other, ''), d.channels_other),
    social_link = coalesce(nullif(k.social_link, ''), d.social_link),
    help_forms = case when cardinality(k.help_forms) > 0 then k.help_forms else d.help_forms end,
    help_other = coalesce(nullif(k.help_other, ''), d.help_other),
    hobbies = case when cardinality(k.hobbies) > 0 then k.hobbies else d.hobbies end,
    hobbies_other = coalesce(nullif(k.hobbies_other, ''), d.hobbies_other),
    benefit_ideas = coalesce(nullif(k.benefit_ideas, ''), d.benefit_ideas),
    sources = case when cardinality(k.sources) > 0 then k.sources else d.sources end,
    sources_other = coalesce(nullif(k.sources_other, ''), d.sources_other),
    photo_url = coalesce(k.photo_url, d.photo_url),
    photo_consent = k.photo_consent or d.photo_consent,
    gdpr_consent_at = greatest(k.gdpr_consent_at, d.gdpr_consent_at),
    prior_count = greatest(k.prior_count, d.prior_count),
    created_at = least(k.created_at, d.created_at),
    role = case when 'admin' in (k.role, d.role) then 'admin' else k.role end,
    status = case when k.status = 'Nový' then d.status else k.status end,
    push_enabled = k.push_enabled and d.push_enabled
  where v.id = p_keep;

  return jsonb_build_object('ok', true, 'id', p_keep);
end $$;

revoke all on function public.admin_merge_volunteers(uuid, uuid) from public, anon;
grant execute on function public.admin_merge_volunteers(uuid, uuid) to authenticated;
