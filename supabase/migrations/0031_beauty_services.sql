begin;

alter table public.services add column if not exists auto_slots boolean not null default false;

create or replace function public.refill_service_slots(p_days integer default 21) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  svc record;
  day date;
  start_at timestamp;
  step integer;
  added integer := 0;
  today date := (now() at time zone 'Africa/Luanda')::date;
begin
  for svc in
    select s.id, s.duration_minutes from public.services s
      join public.stores shop on shop.id = s.store_id
      where s.active and s.auto_slots and shop.status = 'approved'
  loop
    step := greatest(30, ceil(svc.duration_minutes / 30.0)::integer * 30);
    for day in select generate_series(today, today + p_days, interval '1 day')::date loop
      continue when extract(isodow from day) = 7;
      start_at := day + time '09:00';
      while start_at + make_interval(mins => svc.duration_minutes) <= day + time '18:00' loop
        if (start_at at time zone 'Africa/Luanda') > now() + interval '1 hour' and not exists(
          select 1 from public.service_slots x where x.service_id = svc.id
            and x.starts_at < (start_at at time zone 'Africa/Luanda') + make_interval(mins => svc.duration_minutes)
            and x.ends_at > (start_at at time zone 'Africa/Luanda')
        ) then
          insert into public.service_slots(service_id, starts_at, ends_at)
            values (svc.id, start_at at time zone 'Africa/Luanda', (start_at at time zone 'Africa/Luanda') + make_interval(mins => svc.duration_minutes));
          added := added + 1;
        end if;
        start_at := start_at + make_interval(mins => step);
      end loop;
    end loop;
  end loop;
  return added;
end;
$$;
revoke all on function public.refill_service_slots(integer) from public, anon, authenticated;

insert into public.stores (slug, name, description, banner_url, province, city, status, is_official, store_type, delivery_methods, terms_accepted_at)
values
  ('roque-barbearia', 'Roque Barbearia', 'Cortes degradê, desenhos, barba e toalha quente. Marque online o dia e a hora e confirme pelo WhatsApp.',
   'https://jaoisizjlupbkqiepysm.supabase.co/storage/v1/object/public/media/servicos/barba-banner.webp', 'Luanda', 'Luanda', 'approved', true, 'servicos', array['pickup'], now()),
  ('roque-beauty-salao', 'Roque Beauty · Salão de Beleza', 'Tranças, escova, unhas de gel e maquilhagem para eventos. Marque online o dia e a hora e confirme pelo WhatsApp.',
   'https://jaoisizjlupbkqiepysm.supabase.co/storage/v1/object/public/media/servicos/salao-banner.webp', 'Luanda', 'Luanda', 'approved', true, 'servicos', array['pickup'], now())
on conflict (slug) do nothing;

with img(base) as (select 'https://jaoisizjlupbkqiepysm.supabase.co/storage/v1/object/public/media/servicos/'),
rows(store_slug, name, category, price, minutes, image, description) as (values
  ('roque-barbearia', 'Corte degradê (fade)', 'barbearia', 3500, 40, 'barba-fade', E'Degradê baixo, médio ou alto, acabado à navalha. Inclui lavagem rápida e finalização.\n\nFoto: Classic Barbers (CC0), Wikimedia Commons.'),
  ('roque-barbearia', 'Corte com desenho', 'barbearia', 4500, 50, 'barba-desenho', E'Degradê com risca ou desenho à sua escolha. Traga uma referência ou escolha na hora.\n\nFoto: Classic Barbers (CC0), Wikimedia Commons.'),
  ('roque-barbearia', 'Barba com toalha quente', 'barbearia', 2500, 30, 'barba-barba', E'Aparar e desenhar a barba, toalha quente e hidratação.\n\nFoto: Lebu Ayiga (CC BY-SA 4.0), Wikimedia Commons.'),
  ('roque-barbearia', 'Corte + barba', 'barbearia', 5500, 60, 'barba-corte-barba', E'Corte completo e barba com toalha quente, no mesmo horário.\n\nFoto: Gkbediako (CC BY-SA 4.0), Wikimedia Commons.'),
  ('roque-barbearia', 'Corte à máquina', 'barbearia', 2500, 30, 'barba-maquina', E'Corte rápido à máquina, num só pente ou com laterais mais curtas. Indicado também para crianças.\n\nFoto: Azorbli (CC BY-SA 4.0), Wikimedia Commons.'),
  ('roque-beauty-salao', 'Tranças box braids', 'salao', 15000, 240, 'salao-box', E'Box braids médias até aos ombros. O cabelo sintético pode ser trazido pela cliente ou combinado com o salão.\n\nFoto: Randen Pederson (CC BY 2.0), Wikimedia Commons.'),
  ('roque-beauty-salao', 'Tranças crochet', 'salao', 12000, 180, 'salao-crochet', E'Crochet braids com base em nagô. Volume e comprimento combinados na marcação.\n\nFoto: Crystal''s Braiding & Beyond (CC BY-SA 4.0), Wikimedia Commons.'),
  ('roque-beauty-salao', 'Lavagem e escova', 'salao', 5000, 60, 'salao-escova', E'Lavagem, hidratação rápida e escova modelada.\n\nFoto: Mostafameraji (CC0), Wikimedia Commons.'),
  ('roque-beauty-salao', 'Unhas de gel', 'unhas', 6000, 60, 'salao-gel', E'Aplicação de gel nas unhas das mãos, com a cor ou decoração à escolha.\n\nFoto: 15sophieb (CC BY-SA 3.0), Wikimedia Commons.'),
  ('roque-beauty-salao', 'Manicure com verniz', 'unhas', 3000, 40, 'salao-verniz', E'Limpeza, cutículas e verniz tradicional.\n\nFoto: Lelê Breveglieri (CC BY 2.0), Wikimedia Commons.'),
  ('roque-beauty-salao', 'Maquilhagem para eventos', 'maquilhagem', 12000, 60, 'salao-make', E'Maquilhagem completa para casamentos, festas e sessões fotográficas.\n\nFoto: blmurch (CC BY 2.0), Wikimedia Commons.')
)
insert into public.services (store_id, name, category, price, duration_minutes, images, description, auto_slots)
select shop.id, r.name, r.category, r.price, r.minutes, array[(select base from img) || r.image || '.webp'], r.description, true
from rows r join public.stores shop on shop.slug = r.store_slug
where not exists(select 1 from public.services s where s.store_id = shop.id and s.name = r.name);

select public.refill_service_slots(21);

create extension if not exists pg_cron;
select cron.schedule('refill-service-slots', '15 0 * * *', 'select public.refill_service_slots(21)');

commit;
