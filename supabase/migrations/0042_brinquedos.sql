insert into public.categories (slug, name, sort)
values ('brinquedos', 'Brinquedos', 30)
on conflict (slug) do nothing;
