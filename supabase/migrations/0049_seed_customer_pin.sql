begin;

-- O ponto de localização escolhido no checkout passa para a entrega: o motoboy vê-o desde o início
create or replace function public.auto_assign_single_rider() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rider uuid;
  pin text;
  lat double precision;
  lon double precision;
begin
  if new.payment_status is distinct from 'paid' or old.payment_status = 'paid' then return new; end if;
  if exists (select 1 from public.roque_deliveries where order_id = new.id) then return new; end if;
  select user_id into rider from public.roque_riders where active limit 2;
  if rider is null or (select count(*) from public.roque_riders where active) <> 1 then return new; end if;
  pin := new.address->>'map_pin';
  if pin ~ '^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$' then
    lat := split_part(pin, ',', 1)::double precision;
    lon := split_part(pin, ',', 2)::double precision;
    if abs(lat) > 90 or abs(lon) > 180 then lat := null; lon := null; end if;
  end if;
  insert into public.roque_deliveries(order_id, rider_id, order_code, status, customer_latitude, customer_longitude, customer_located_at)
    values (new.id, rider, new.code, 'assigned', lat, lon, case when lat is not null then new.created_at end);
  insert into public.roque_delivery_events(order_id, status) values (new.id, 'assigned');
  return new;
end $$;

commit;
