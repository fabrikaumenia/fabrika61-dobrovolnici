-- Fotky k šichtám a podujatiam (zobrazia sa v detaile termínu pod obsahom).
-- Súbory sa ukladajú do bucketu "news" (priečinok terms/), zápis smie len admin (politika news_admin_write).
alter table public.terms add column if not exists photos text[] not null default '{}';
