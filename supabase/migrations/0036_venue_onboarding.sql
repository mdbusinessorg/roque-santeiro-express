begin;

alter table public.stores
  add column venue_type text check (venue_type in ('barbearia','salao','maquilhagem','unhas','estetica','massagem','fotografia','reparacao','outro')),
  add column opening_days smallint[] not null default '{1,2,3,4,5,6}',
  add column opening_from time not null default '09:00',
  add column opening_until time not null default '18:00',
  add constraint venue_opening_hours check (
    cardinality(opening_days) between 1 and 7 and array_position(opening_days, null) is null
    and opening_days <@ array[1,2,3,4,5,6,7]::smallint[] and opening_from < opening_until
  );

alter table public.services add column application_pending boolean not null default false;

create policy service_venues_roque_insert on public.stores as restrictive for insert to authenticated
  with check (store_type is distinct from 'servicos' or public.is_roque_admin());

create function public.submit_service_venue(p_venue jsonb, p_services jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  applicant uuid := auth.uid();
  venue uuid;
  days smallint[];
  opens time := (p_venue->>'opening_from')::time;
  closes time := (p_venue->>'opening_until')::time;
  gallery text[];
  item record;
  image text;
  media_pattern text;
begin
  if applicant is null then raise exception 'Inicie sessão para enviar a candidatura.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(applicant::text, 0));
  if exists (select 1 from public.stores where owner_id = applicant and store_type = 'servicos') then
    raise exception 'Já tem uma candidatura para um espaço de serviços.';
  end if;
  if coalesce(p_venue->>'whatsapp', '') !~ '^[1-9][0-9]{6,14}$' then
    raise exception 'Indique um número de WhatsApp válido com indicativo.';
  end if;
  if not coalesce(btrim(p_venue->>'name') <> '' and length(p_venue->>'name') <= 100
    and btrim(p_venue->>'city') <> '' and length(p_venue->>'city') <= 100
    and btrim(p_venue->>'address') <> '' and length(p_venue->>'address') <= 240
    and btrim(p_venue->>'province') <> '' and length(p_venue->>'province') <= 100
    and p_venue->>'slug' ~ '^[a-z0-9-]{1,150}$'
    and p_venue->>'venue_type' <> '' and p_venue->>'banner_url' <> '', false) then
    raise exception 'Preencha os dados e indique a foto de capa do espaço.';
  end if;
  select coalesce(array_agg(distinct d::smallint order by d::smallint), '{}') into days
    from jsonb_array_elements_text(p_venue->'opening_days') as a(d);
  if opens is null or closes is null or opens >= closes or cardinality(days) = 0 then
    raise exception 'Indique os dias e um horário de funcionamento válido.';
  end if;
  if coalesce(jsonb_array_length(p_services), 0) not between 1 and 12 then
    raise exception 'Inclua entre 1 e 12 serviços.';
  end if;
  select coalesce(array_agg(url order by position), '{}') into gallery
    from jsonb_array_elements_text(p_venue->'gallery') with ordinality as a(url, position);
  if cardinality(gallery) > 8 then raise exception 'A galeria aceita até 8 fotografias.'; end if;
  media_pattern := '^https://[a-z0-9]+[.]supabase[.]co/storage/v1/object/public/media/' || applicant::text || '/espacos/[a-f0-9]{64}[.](png|jpg)$';
  foreach image in array (gallery || array[p_venue->>'banner_url', p_venue->>'logo_url']) loop
    if image is not null and image !~ media_pattern then raise exception 'Carregue as fotos através do formulário.'; end if;
  end loop;
  insert into public.stores (owner_id, slug, name, whatsapp, province, city, address, description, store_type,
    venue_type, status, banner_url, logo_url, gallery, opening_days, opening_from, opening_until, terms_accepted_at, delivery_methods)
  values (applicant, p_venue->>'slug', btrim(p_venue->>'name'), p_venue->>'whatsapp', p_venue->>'province',
    btrim(p_venue->>'city'), btrim(p_venue->>'address'), left(p_venue->>'description', 2000), 'servicos',
    p_venue->>'venue_type', 'pending', p_venue->>'banner_url', p_venue->>'logo_url', gallery, days, opens, closes, now(), '{}')
  returning id into venue;
  for item in select * from jsonb_to_recordset(p_services)
    as a(name text, category text, price numeric, duration_minutes integer, description text, images text[])
  loop
    if not coalesce(btrim(item.name) <> '' and btrim(item.description) <> '' and item.duration_minutes between 5 and 720, false) then
      raise exception 'Preencha o nome, a descrição e a duração de cada serviço.';
    end if;
    if make_interval(mins => item.duration_minutes) > closes - opens then
      raise exception 'Cada serviço deve caber no horário de funcionamento.';
    end if;
    if coalesce(cardinality(item.images), 0) > 1 or exists (select 1 from unnest(item.images) as i(url) where url is null or url !~ media_pattern) then
      raise exception 'Carregue a foto do serviço através do formulário.';
    end if;
    insert into public.services (store_id, name, category, price, duration_minutes, description, images, active, application_pending)
    values (venue, btrim(item.name), item.category, item.price, item.duration_minutes, left(item.description, 2000), coalesce(item.images, '{}'), false, true);
  end loop;
  return venue;
end;
$$;
revoke all on function public.submit_service_venue(jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.submit_service_venue(jsonb,jsonb) to authenticated;

create function public.fill_venue_service_slots(p_days integer, p_venue uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  svc record;
  day date;
  start_at timestamp;
  starts timestamptz;
  ends timestamptz;
  step integer;
  added integer := 0;
  inserted integer;
  today date := (now() at time zone 'Africa/Luanda')::date;
begin
  for svc in
    select s.id, s.duration_minutes, shop.opening_days, shop.opening_from, shop.opening_until
    from public.services s join public.stores shop on shop.id = s.store_id
    where s.active and s.auto_slots and shop.status = 'approved' and (p_venue is null or shop.id = p_venue)
  loop
    step := greatest(30, ceil(svc.duration_minutes / 30.0)::integer * 30);
    for day in select generate_series(today, today + p_days, interval '1 day')::date loop
      continue when not (extract(isodow from day)::smallint = any(svc.opening_days));
      start_at := day + svc.opening_from;
      while start_at + make_interval(mins => svc.duration_minutes) <= day + svc.opening_until loop
        starts := start_at at time zone 'Africa/Luanda';
        ends := starts + make_interval(mins => svc.duration_minutes);
        if starts > now() + interval '1 hour' and not exists (
          select 1 from public.service_slots x where x.service_id = svc.id and x.starts_at < ends and x.ends_at > starts
        ) then
          insert into public.service_slots(service_id, starts_at, ends_at) values (svc.id, starts, ends)
          on conflict (service_id, starts_at) do nothing;
          get diagnostics inserted = row_count;
          added := added + inserted;
        end if;
        start_at := start_at + make_interval(mins => step);
      end loop;
    end loop;
  end loop;
  return added;
end;
$$;
revoke all on function public.fill_venue_service_slots(integer,uuid) from public, anon, authenticated;

create or replace function public.refill_service_slots(p_days integer default 21) returns integer
language sql security definer set search_path = '' as $$
  select public.fill_venue_service_slots(p_days, null);
$$;

create function public.publish_venue_services() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.services set active = true, auto_slots = true, application_pending = false
    where store_id = new.id and application_pending;
  perform public.fill_venue_service_slots(21, new.id);
  return new;
end;
$$;
revoke all on function public.publish_venue_services() from public, anon, authenticated;
create trigger publish_venue_services after update of status on public.stores for each row
  when (new.store_type = 'servicos' and new.status = 'approved' and old.status is distinct from new.status)
  execute function public.publish_venue_services();

commit;
