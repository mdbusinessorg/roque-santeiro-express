begin;

do $$
declare
  manager uuid := gen_random_uuid();
  customer uuid := gen_random_uuid();
  other_customer uuid := gen_random_uuid();
  shop uuid;
  service uuid;
  slot uuid;
  booking uuid;
  starting timestamptz := now() + interval '1 day';
begin
  insert into auth.users(id, email) values (manager, 'service-manager@example.invalid'),
    (customer, 'service-customer@example.invalid'), (other_customer, 'service-other@example.invalid');
  perform set_config('request.jwt.claim.sub', '', true);
  update public.profiles set role = 'super_admin' where id = manager;
  insert into public.stores(owner_id, slug, name, status) values (manager, 'service-test-shop', 'Test shop', 'approved') returning id into shop;
  insert into public.services(store_id, name, duration_minutes, price) values (shop, 'Test service', 45, 1000) returning id into service;
  perform set_config('request.jwt.claim.sub', manager::text, true);
  slot := public.add_service_slot(service, starting);
  begin
    perform public.add_service_slot(service, starting + interval '15 minutes');
    raise exception 'Overlapping appointment slot was accepted.';
  exception when raise_exception then
    if sqlerrm <> 'Este horário sobrepõe-se a outro horário do serviço.' then raise; end if;
  end;
  if not exists(select 1 from public.list_available_service_slots(service) a where a.id = slot) then
    raise exception 'New slot is not visible to customers.';
  end if;
  perform set_config('request.jwt.claim.sub', customer::text, true);
  booking := public.book_service_slot(slot, 'Test customer', '900000000');
  if public.book_service_slot(slot, 'Test customer', '900000000') <> booking then
    raise exception 'Booking retry was not idempotent.';
  end if;
  if exists(select 1 from public.list_available_service_slots(service) a where a.id = slot) then
    raise exception 'Booked slot still visible.';
  end if;
  perform set_config('request.jwt.claim.sub', other_customer::text, true);
  begin
    perform public.book_service_slot(slot, 'Other customer', '900000001');
    raise exception 'Second customer was allowed to book the slot.';
  exception when raise_exception then
    if sqlerrm <> 'Este horário já foi marcado. Escolha outro.' then raise; end if;
  end;
  update public.service_bookings set status = 'cancelled' where id = booking;
  if not exists(select 1 from public.list_available_service_slots(service) a where a.id = slot) then
    raise exception 'Cancelled slot was not released.';
  end if;
  if has_table_privilege('anon', 'public.service_bookings', 'SELECT') then
    raise exception 'Anonymous visitors can read bookings.';
  end if;
end;
$$;

select 'Service scheduling checks passed.' as result;
rollback;
