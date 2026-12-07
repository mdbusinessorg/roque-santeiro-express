begin;

create function public.is_roque_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'super_admin');
$$;

create policy settings_roque_merchandising_insert on public.settings as restrictive for insert to authenticated
  with check (key <> 'home_merchandising' or public.is_roque_admin());
create policy settings_roque_merchandising_update on public.settings as restrictive for update to authenticated
  using (key <> 'home_merchandising' or public.is_roque_admin())
  with check (key <> 'home_merchandising' or public.is_roque_admin());
create policy settings_roque_merchandising_delete on public.settings as restrictive for delete to authenticated
  using (key <> 'home_merchandising' or public.is_roque_admin());

create table public.services (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id),
  name text not null check (char_length(name) between 1 and 100),
  description text not null default '',
  images text[] not null default '{}' check (cardinality(images) <= 6),
  price numeric(14,2) not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes between 5 and 720),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.service_slots (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  unique(service_id, starts_at)
);

create table public.service_bookings (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.service_slots(id),
  customer_id uuid not null references public.profiles(id),
  customer_name text not null check (char_length(customer_name) between 1 and 100),
  customer_phone text not null check (char_length(customer_phone) between 7 and 32),
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
  created_at timestamptz not null default now()
);
create unique index service_bookings_one_per_slot on public.service_bookings(slot_id) where status <> 'cancelled';

alter table public.services enable row level security;
alter table public.service_slots enable row level security;
alter table public.service_bookings enable row level security;
revoke all on public.services, public.service_slots, public.service_bookings from public, anon, authenticated;
grant select on public.services to anon, authenticated;
grant insert, update on public.services to authenticated;
grant select on public.service_slots, public.service_bookings to authenticated;
grant update(status) on public.service_bookings to authenticated;

create policy services_public_read on public.services for select using (
  active and exists(select 1 from public.stores where id = store_id and status = 'approved')
);
create policy services_roque_manage on public.services for all to authenticated using (public.is_roque_admin()) with check (public.is_roque_admin());
create policy slots_roque_read on public.service_slots for select to authenticated using (public.is_roque_admin());
create policy bookings_read on public.service_bookings for select to authenticated using (customer_id = auth.uid() or public.is_roque_admin());
create policy bookings_roque_update on public.service_bookings for update to authenticated using (public.is_roque_admin() and status <> 'cancelled')
  with check (public.is_roque_admin() and status in ('confirmed','cancelled'));

create function public.add_service_slot(p_service uuid, p_starts_at timestamptz) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  minutes integer;
  finish timestamptz;
  slot uuid;
begin
  if not public.is_roque_admin() then raise exception 'Sem permissão para criar horários.'; end if;
  if p_starts_at is null or p_starts_at <= now() then raise exception 'Escolha uma data e hora futuras.'; end if;
  select duration_minutes into strict minutes from public.services where id = p_service for update;
  finish := p_starts_at + make_interval(mins => minutes);
  if exists(select 1 from public.service_slots where service_id = p_service and starts_at < finish and ends_at > p_starts_at) then
    raise exception 'Este horário sobrepõe-se a outro horário do serviço.';
  end if;
  insert into public.service_slots(service_id, starts_at, ends_at) values (p_service, p_starts_at, finish) returning id into slot;
  return slot;
end;
$$;

create function public.list_available_service_slots(p_service uuid) returns table (id uuid, starts_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, a.starts_at from public.service_slots a
    join public.services s on s.id = a.service_id
    join public.stores shop on shop.id = s.store_id
    where s.id = p_service and s.active and shop.status = 'approved' and a.starts_at > now()
      and not exists(select 1 from public.service_bookings b where b.slot_id = a.id and b.status <> 'cancelled')
    order by a.starts_at limit 60;
$$;

create function public.book_service_slot(p_slot uuid, p_name text, p_phone text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  customer uuid := auth.uid();
  current_booking public.service_bookings;
begin
  if customer is null then raise exception 'Inicie sessão para agendar.'; end if;
  perform a.id from public.service_slots a where a.id = p_slot for update;
  if not found then raise exception 'Horário indisponível.'; end if;
  select * into current_booking from public.service_bookings where slot_id = p_slot and status <> 'cancelled';
  if found then
    if current_booking.customer_id = customer then return current_booking.id; end if;
    raise exception 'Este horário já foi marcado. Escolha outro.';
  end if;
  if not exists(
    select 1 from public.service_slots a join public.services s on s.id = a.service_id
      join public.stores shop on shop.id = s.store_id
      where a.id = p_slot and a.starts_at > now() and s.active and shop.status = 'approved'
  ) then raise exception 'Horário indisponível.'; end if;
  insert into public.service_bookings(slot_id, customer_id, customer_name, customer_phone)
    values(p_slot, customer, btrim(p_name), btrim(p_phone)) returning * into current_booking;
  return current_booking.id;
end;
$$;

revoke all on function public.add_service_slot(uuid,timestamptz), public.list_available_service_slots(uuid), public.book_service_slot(uuid,text,text) from public, anon, authenticated;
grant execute on function public.add_service_slot(uuid,timestamptz), public.book_service_slot(uuid,text,text) to authenticated;
grant execute on function public.list_available_service_slots(uuid) to anon, authenticated;

commit;
