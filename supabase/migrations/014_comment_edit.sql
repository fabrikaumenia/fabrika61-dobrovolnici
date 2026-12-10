-- Úprava komentára: autor môže zmeniť text svojho komentára (zmení sa len text, uloží sa čas úpravy).
alter table public.comments add column if not exists edited_at timestamptz;

drop policy if exists comments_update on public.comments;
create policy comments_update on public.comments for update to authenticated
  using (volunteer_id = public.my_volunteer_id())
  with check (volunteer_id = public.my_volunteer_id());

create or replace function public.comment_edit_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  new.id := old.id; new.news_id := old.news_id; new.term_id := old.term_id;
  new.volunteer_id := old.volunteer_id; new.created_at := old.created_at;
  new.edited_at := case when new.body is distinct from old.body then now() else old.edited_at end;
  return new;
end $$;
drop trigger if exists comments_edit_guard on public.comments;
create trigger comments_edit_guard before update on public.comments for each row execute function public.comment_edit_guard();

drop function if exists public.comments_feed();
create function public.comments_feed()
returns table (id uuid, news_id uuid, term_id uuid, volunteer_id uuid, body text, created_at timestamptz, edited_at timestamptz,
               first_name text, last_name text, nick text, photo_url text)
language sql stable security definer set search_path = public as $$
  select c.id, c.news_id, c.term_id, c.volunteer_id, c.body, c.created_at, c.edited_at, v.first_name, v.last_name, v.nick, v.photo_url
  from public.comments c join public.volunteers v on v.id = c.volunteer_id
  where auth.uid() is not null
  order by c.created_at
$$;
revoke all on function public.comments_feed() from public, anon;
grant execute on function public.comments_feed() to authenticated;
