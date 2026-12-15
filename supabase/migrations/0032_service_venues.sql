begin;

alter table public.stores add column gallery text[] not null default '{}',
  add column gallery_credits text,
  add constraint store_gallery_size check (cardinality(gallery) <= 12);

create policy service_venues_roque_update on public.stores as restrictive for update to authenticated
  using (store_type is distinct from 'servicos' or public.is_roque_admin())
  with check (store_type is distinct from 'servicos' or public.is_roque_admin());

update public.stores
set slug = 'barbearia-kandengue-style', name = 'Barbearia Kandengue Style',
    is_official = false, is_demo = true, address = null,
    description = 'Cortes degradê, barba e toalha quente. Consulte os serviços e escolha o seu horário.',
    gallery = array(select 'https://jaoisizjlupbkqiepysm.supabase.co/storage/v1/object/public/media/servicos/galeria/' || photo || '.webp'
      from unnest(array['barba-00','barba-01','barba-03','barba-12','barba-14']) photo),
    gallery_credits = 'Classic Barbers — Wikimedia Commons, CC0 (fotos de referência, convertidas para WebP).'
where slug = 'roque-barbearia';

update public.stores
set slug = 'salao-beleza-da-banda', name = 'Salão Beleza da Banda',
    is_official = false, is_demo = true, address = null,
    description = 'Tranças, unhas de gel e maquilhagem para eventos. Consulte os serviços e escolha o seu horário.',
    gallery = array(select 'https://jaoisizjlupbkqiepysm.supabase.co/storage/v1/object/public/media/servicos/galeria/' || photo || '.webp'
      from unnest(array['salao-21','salao-22','salao-23','salao-26','salao-27']) photo),
    gallery_credits = E'Wikimedia Commons — fotos de referência convertidas para WebP:\nRanden Pederson — CC BY 2.0 — https://commons.wikimedia.org/wiki/File:Box_Braids.jpg\nCrystal’s Braiding & Beyond — CC BY-SA 4.0 — https://commons.wikimedia.org/wiki/File:Crystal%27s_Braiding_%26_Beyond.jpg\nMostafameraji — CC0 — https://commons.wikimedia.org/wiki/File:A_beauty_salon_in_Iran,_Mashhad,_Free_Photo_Wikipedia,_Mostafa_Meraji_05.jpg\nblmurch — CC BY 2.0 — https://commons.wikimedia.org/wiki/File:Makeup_application_(6297914750).jpg\n15sophieb — CC BY-SA 3.0 — https://commons.wikimedia.org/wiki/File:Gel_Nails_Pink_Orange_and_White_Design.jpg'
where slug = 'roque-beauty-salao';

with removed as (
  select s.id from public.services s join public.stores v on v.id = s.store_id
  where (v.slug = 'barbearia-kandengue-style' and s.name not in ('Corte degradê (fade)', 'Corte + barba', 'Barba com toalha quente'))
     or (v.slug = 'salao-beleza-da-banda' and s.name not in ('Tranças box braids', 'Unhas de gel', 'Maquilhagem para eventos'))
)
update public.services set active = false, auto_slots = false where id in (select id from removed);

delete from public.service_slots a using public.services s, public.stores v
where s.id = a.service_id and v.id = s.store_id and v.slug in ('barbearia-kandengue-style','salao-beleza-da-banda')
  and not s.active and not exists (select 1 from public.service_bookings b where b.slot_id = a.id);

delete from public.services s using public.stores v
where v.id = s.store_id and v.slug in ('barbearia-kandengue-style','salao-beleza-da-banda')
  and not s.active and not exists (select 1 from public.service_slots a where a.service_id = s.id);

create function public.venue_availability(p_stores uuid[])
returns table (store_id uuid, free_today integer, next_free timestamptz)
language sql stable security definer set search_path = '' as $$
  select v.id, count(distinct a.starts_at) filter (
    where a.starts_at < ((date_trunc('day', now() at time zone 'Africa/Luanda') + interval '1 day') at time zone 'Africa/Luanda')
  )::integer, min(a.starts_at)
  from public.stores v
  left join public.services s on s.store_id = v.id and s.active
  left join public.service_slots a on a.service_id = s.id and a.starts_at > now()
    and not exists (select 1 from public.service_bookings b where b.slot_id = a.id and b.status <> 'cancelled')
  where v.id = any(p_stores) and v.status = 'approved' and v.store_type = 'servicos'
  group by v.id;
$$;
revoke all on function public.venue_availability(uuid[]) from public;
grant execute on function public.venue_availability(uuid[]) to anon, authenticated;

commit;
