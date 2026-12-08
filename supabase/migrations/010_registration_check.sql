-- 010: kontrola pri registrácii – či už človeka poznáme (podľa e-mailu alebo telefónu)
-- Volá sa z registračného formulára po 1. kroku, ešte pred vytvorením účtu (aj neprihlásený).
-- Vracia len stav a skrytú nápovedu e-mailu, nikdy meno ani iné údaje.
--   status 'account' = už má prihlásenie → aplikácia ho pošle prihlásiť sa
--   status 'profile' = je v evidencii bez prihlásenia → registrácia ho s profilom spáruje
--   status 'none'    = nový človek

create or replace function public.mask_email(e text) returns text
language sql immutable as $$
  select case when e is null or position('@' in e) = 0 then null
    else left(split_part(e, '@', 1), case when length(split_part(e, '@', 1)) <= 3 then 1 else 2 end)
      || '•••@' || split_part(e, '@', 2) end
$$;

create or replace function public.registration_check(p_email text, p_phone text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  em text := lower(trim(coalesce(p_email, '')));
  ph text := public.norm_phone(p_phone);
  hint text;
  n int;
begin
  if em <> '' and (
       exists (select 1 from public.volunteers where lower(email) = em and user_id is not null)
       or exists (select 1 from auth.users where lower(email) = em)) then
    return jsonb_build_object('status', 'account', 'by', 'email');
  end if;

  if ph is not null then
    select count(*), min(email) into n, hint
      from public.volunteers where user_id is not null and public.norm_phone(phone) = ph;
    if n > 0 then
      return jsonb_build_object('status', 'account', 'by', 'phone',
        'hint', case when n = 1 then public.mask_email(hint) end);
    end if;
  end if;

  if em <> '' and exists (select 1 from public.volunteers where lower(email) = em and user_id is null) then
    return jsonb_build_object('status', 'profile', 'by', 'email');
  end if;
  if ph is not null and (select count(*) from public.volunteers where user_id is null and public.norm_phone(phone) = ph) = 1 then
    return jsonb_build_object('status', 'profile', 'by', 'phone');
  end if;

  return jsonb_build_object('status', 'none');
end $$;

revoke all on function public.registration_check(text, text) from public;
grant execute on function public.registration_check(text, text) to anon, authenticated;
revoke all on function public.mask_email(text) from public, anon, authenticated;
