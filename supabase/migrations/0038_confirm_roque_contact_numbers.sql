insert into public.settings (key, value) values ('contact', '{"whatsapp":"244926115429"}')
on conflict (key) do update set value = coalesce(public.settings.value, '{}'::jsonb) || excluded.value;

update public.stores set whatsapp = '244926115429'
where slug in ('barbearia-kandengue-style', 'salao-beleza-da-banda');

insert into public.settings (key, value)
values ('payment', '{"multicaixa_express_phone":"244926115429","paypay_phone":"244926115429","unitel_money_phone":"244926115429"}')
on conflict (key) do update
set value = (coalesce(public.settings.value, '{}'::jsonb) - 'multicaixa_express' - 'paypay' - 'unitel_money') || excluded.value;
