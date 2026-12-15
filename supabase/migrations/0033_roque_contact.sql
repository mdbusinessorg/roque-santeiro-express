begin;

insert into public.settings (key, value) values ('contact', '{"whatsapp":"244926115419"}')
on conflict (key) do update set value = coalesce(settings.value, '{}'::jsonb) || excluded.value;

update public.stores set whatsapp = '244926115419'
where slug in ('barbearia-kandengue-style', 'salao-beleza-da-banda');

commit;
