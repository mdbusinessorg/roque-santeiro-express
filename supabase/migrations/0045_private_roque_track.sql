begin;

create table public.roque_riders (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  active boolean not null default true
);
create table public.roque_deliveries (
  order_id uuid primary key references public.orders on delete cascade,
  rider_id uuid references public.roque_riders(user_id) on delete restrict,
  order_code text not null,
  status text not null check (status in ('assigned','picked_up','en_route','delivered','cancelled')),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  accuracy double precision check (accuracy between 0 and 10000),
  located_at timestamptz,
  updated_at timestamptz not null default now()
);
create index roque_deliveries_rider_idx on public.roque_deliveries(rider_id,updated_at desc);
create index roque_deliveries_code_idx on public.roque_deliveries(order_code);
create table public.roque_delivery_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.roque_deliveries on delete cascade,
  status text not null,
  created_at timestamptz not null default now()
);
create index roque_delivery_events_order_idx on public.roque_delivery_events(order_id,created_at desc);
create table public.roque_delivery_locations (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.roque_deliveries on delete cascade,
  rider_id uuid references public.roque_riders(user_id) on delete restrict,
  latitude double precision not null,
  longitude double precision not null,
  accuracy double precision not null,
  located_at timestamptz not null default now()
);
create index roque_delivery_locations_order_idx on public.roque_delivery_locations(order_id,located_at desc);

create function public.can_read_roque_delivery(p_order uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and ((select public.is_roque_admin()) or exists (
    select 1 from public.roque_deliveries d join public.orders o on o.id=d.order_id
    left join public.roque_riders r on r.user_id=d.rider_id
    where d.order_id=p_order and (o.customer_id=auth.uid() or (r.user_id=auth.uid() and r.active))
  ));
$$;
revoke all on function public.can_read_roque_delivery(uuid) from public, anon;
grant execute on function public.can_read_roque_delivery(uuid) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['roque_riders','roque_deliveries','roque_delivery_events','roque_delivery_locations'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
  end loop;
end $$;
create policy rider_read on public.roque_riders for select to authenticated using (user_id=(select auth.uid()) or (select public.is_roque_admin()));
create policy delivery_read on public.roque_deliveries for select to authenticated using (public.can_read_roque_delivery(order_id));
create policy delivery_event_read on public.roque_delivery_events for select to authenticated using (public.can_read_roque_delivery(order_id));
create policy delivery_location_admin_read on public.roque_delivery_locations for select to authenticated using ((select public.is_roque_admin()));

create function public.save_roque_rider(p_email text, p_name text, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare rider uuid;
begin
  if not public.is_roque_admin() then raise exception 'Sem permissão' using errcode='42501'; end if;
  select id into rider from auth.users where lower(email)=lower(btrim(p_email)) and email_confirmed_at is not null;
  if rider is null then raise exception 'O motoboy precisa de uma conta com email confirmado.'; end if;
  perform 1 from public.roque_riders where user_id=rider for update;
  if not p_active and exists(select 1 from public.roque_deliveries where rider_id=rider and status not in ('delivered','cancelled')) then
    raise exception 'Reatribua ou encerre as entregas activas antes de suspender o motoboy.';
  end if;
  insert into public.roque_riders(user_id,name,active) values(rider,btrim(p_name),p_active)
  on conflict(user_id) do update set name=excluded.name,active=excluded.active;
end $$;

create function public.assign_roque_delivery(p_order uuid, p_rider uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; d public.roque_deliveries;
begin
  if not public.is_roque_admin() then raise exception 'Sem permissão' using errcode='42501'; end if;
  select * into o from public.orders where id=p_order for update;
  if not found or o.status in ('delivered','cancelled','refunded','refund_requested')
     or (o.payment_status <> 'paid' and o.payment_method is distinct from 'cash_on_delivery') then
    raise exception 'A encomenda não está disponível para entrega.';
  end if;
  perform 1 from public.roque_riders where user_id=p_rider and active for share;
  if not found then raise exception 'Seleccione um motoboy activo.'; end if;
  select * into d from public.roque_deliveries where order_id=p_order for update;
  if d.status in ('delivered','cancelled') then raise exception 'A entrega já foi encerrada.'; end if;
  if d.rider_id = p_rider then return; end if;
  insert into public.roque_deliveries(order_id,rider_id,order_code,status) values(p_order,p_rider,o.code,'assigned')
  on conflict(order_id) do update set rider_id=excluded.rider_id,status=excluded.status,latitude=null,longitude=null,
    accuracy=null,located_at=null,updated_at=now();
  insert into public.roque_delivery_events(order_id,status) values(p_order,case when d.order_id is null then 'assigned' else 'reassigned' end);
end $$;

create function public.roque_rider_destination(p_order uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('address',o.address,'contact_name',o.contact_name,'contact_phone',o.contact_phone,'notes',o.notes)
  from public.orders o join public.roque_deliveries d on d.order_id=o.id
  join public.roque_riders r on r.user_id=d.rider_id
  where d.order_id=p_order and d.status not in ('delivered','cancelled')
    and ((select public.is_roque_admin()) or (r.active and r.user_id=auth.uid()));
$$;

create function public.set_roque_delivery_status(p_order uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.roque_deliveries; admin boolean := public.is_roque_admin();
begin
  perform 1 from public.orders where id=p_order for update;
  select * into d from public.roque_deliveries where order_id=p_order for update;
  if not found or not (admin or exists(select 1 from public.roque_riders r where r.user_id=auth.uid() and r.active and d.rider_id=r.user_id)) then
    raise exception 'Sem permissão' using errcode='42501';
  end if;
  if d.status=p_status then return; end if;
  if p_status is null or not coalesce((d.status='assigned' and p_status='picked_up') or
    (d.status='picked_up' and p_status='en_route') or (d.status='en_route' and p_status='delivered') or
    (admin and d.status in ('assigned','picked_up','en_route') and p_status='cancelled'),false) then
    raise exception 'A mudança de estado não é válida.';
  end if;
  update public.roque_deliveries set status=p_status,updated_at=now() where order_id=p_order;
  insert into public.roque_delivery_events(order_id,status) values(p_order,p_status);
  if p_status in ('en_route','delivered') then
    update public.orders set status=case when p_status='delivered' then 'delivered' else 'shipped' end
      where id=p_order and status not in ('cancelled','refunded','refund_requested','delivered');
    with updated as (
      update public.sub_orders set status=case when p_status='delivered' then 'delivered' else 'shipped' end
        where order_id=p_order and status not in ('cancelled','returned','delivered')
        returning id,status
    ) insert into public.sub_order_events(sub_order_id,status,note,actor_id)
      select id,status,'Roque Track',auth.uid() from updated;
  end if;
end $$;

create function public.update_roque_delivery_position(p_order uuid, p_lat double precision, p_lon double precision, p_accuracy double precision) returns boolean
language plpgsql security definer set search_path = '' as $$
declare d public.roque_deliveries; stamp timestamptz := clock_timestamp();
begin
  select * into d from public.roque_deliveries where order_id=p_order for update;
  if not found or d.status <> 'en_route' or not exists(
    select 1 from public.roque_riders r where r.user_id=auth.uid() and r.active and d.rider_id=r.user_id
  ) then raise exception 'Partilha de localização indisponível.' using errcode='42501'; end if;
  if not coalesce(p_lat between -90 and 90 and p_lon between -180 and 180 and p_accuracy between 0 and 10000,false) then
    raise exception 'Localização inválida' using errcode='22023';
  end if;
  if d.located_at is not null and d.located_at > stamp - interval '8 seconds' then return false; end if;
  update public.roque_deliveries set latitude=p_lat,longitude=p_lon,accuracy=p_accuracy,located_at=stamp,updated_at=stamp where order_id=p_order;
  insert into public.roque_delivery_locations(order_id,rider_id,latitude,longitude,accuracy,located_at)
    values(p_order,d.rider_id,p_lat,p_lon,p_accuracy,stamp);
  return true;
end $$;

create function public.stop_closed_roque_delivery() returns trigger
language plpgsql security definer set search_path = '' as $$
declare terminal text := case when new.status='delivered' then 'delivered' else 'cancelled' end;
begin
  with stopped as (
    update public.roque_deliveries set status=terminal,updated_at=now()
    where order_id=new.id and status not in ('delivered','cancelled') returning order_id
  ) insert into public.roque_delivery_events(order_id,status) select order_id,terminal from stopped;
  return new;
end $$;
create trigger stop_closed_roque_delivery after update of status on public.orders
  for each row when (new.status is distinct from old.status and new.status in ('delivered','cancelled','refunded','refund_requested'))
  execute function public.stop_closed_roque_delivery();

revoke all on function public.save_roque_rider(text,text,boolean),
  public.assign_roque_delivery(uuid,uuid), public.roque_rider_destination(uuid),
  public.set_roque_delivery_status(uuid,text), public.update_roque_delivery_position(uuid,double precision,double precision,double precision) from public, anon;
grant execute on function public.save_roque_rider(text,text,boolean),
  public.assign_roque_delivery(uuid,uuid), public.roque_rider_destination(uuid),
  public.set_roque_delivery_status(uuid,text), public.update_roque_delivery_position(uuid,double precision,double precision,double precision) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.roque_deliveries, public.roque_delivery_events;
  end if;
end $$;

commit;
