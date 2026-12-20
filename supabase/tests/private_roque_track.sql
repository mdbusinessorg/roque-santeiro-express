begin;

insert into auth.users(id,email,email_confirmed_at) values
  ('cc110000-0000-0000-0000-000000000001','track-owner@example.invalid',now()),
  ('cc110000-0000-0000-0000-000000000002','track-operator@example.invalid',now()),
  ('cc110000-0000-0000-0000-000000000003','track-first-rider@example.invalid',now()),
  ('cc110000-0000-0000-0000-000000000004','track-replacement@example.invalid',now()),
  ('cc110000-0000-0000-0000-000000000005','track-unrelated@example.invalid',now());
update public.profiles set role='super_admin' where id='cc110000-0000-0000-0000-000000000002';
insert into public.orders(id,customer_id,code,status,payment_method,payment_status,contact_name,contact_phone)
values('cc220000-0000-0000-0000-000000000001','cc110000-0000-0000-0000-000000000001','RS-ZTRACK','paid','transfer','paid','Test Buyer','900000000');

set local role authenticated;
do $$
declare
  order_uuid constant uuid := 'cc220000-0000-0000-0000-000000000001';
  owner constant uuid := 'cc110000-0000-0000-0000-000000000001';
  admin constant uuid := 'cc110000-0000-0000-0000-000000000002';
  rider_one constant uuid := 'cc110000-0000-0000-0000-000000000003';
  rider_two constant uuid := 'cc110000-0000-0000-0000-000000000004';
  outsider constant uuid := 'cc110000-0000-0000-0000-000000000005';
begin
  perform set_config('request.jwt.claim.sub',admin::text,true);
  perform public.save_roque_rider('track-first-rider@example.invalid','Rider One',true);
  perform public.save_roque_rider('track-replacement@example.invalid','Rider Two',true);
  perform public.assign_roque_delivery(order_uuid,rider_one);
  perform set_config('request.jwt.claim.sub',rider_one::text,true);
  if not exists(select 1 from public.roque_deliveries where order_id=order_uuid)
    or public.roque_rider_destination(order_uuid)->>'contact_name' is distinct from 'Test Buyer'
  then raise exception 'Assigned rider cannot read delivery'; end if;
  begin
    perform public.set_roque_delivery_status(order_uuid,'delivered');
    raise exception 'Skipped delivery state';
  exception when raise_exception then
    if sqlerrm <> 'A mudança de estado não é válida.' then raise; end if;
  end;
  perform public.set_roque_delivery_status(order_uuid,'picked_up');
  perform public.set_roque_delivery_status(order_uuid,'en_route');
  if not public.update_roque_delivery_position(order_uuid,-8.8,13.2,21) then raise exception 'Position not stored'; end if;
  if public.update_roque_delivery_position(order_uuid,-8.7,13.1,21) then raise exception 'Rate limit failed'; end if;
  perform set_config('request.jwt.claim.sub',owner::text,true);
  if not exists(select 1 from public.roque_deliveries where order_id=order_uuid and latitude=-8.8)
    or not exists(select 1 from public.roque_delivery_events where order_id=order_uuid and status='en_route')
  then raise exception 'Owner cannot see position or events'; end if;
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  if exists(select 1 from public.roque_deliveries where order_id=order_uuid)
    or exists(select 1 from public.roque_delivery_events where order_id=order_uuid)
    or public.roque_rider_destination(order_uuid) is not null
  then raise exception 'Private data visible to outsider'; end if;
  begin
    perform public.update_roque_delivery_position(order_uuid,0,0,21);
    raise exception 'Outsider could write GPS';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',admin::text,true);
  if not exists (select 1 from public.roque_delivery_locations where order_id=order_uuid) then raise exception 'History missing'; end if;
  perform public.assign_roque_delivery(order_uuid,rider_two);
  perform set_config('request.jwt.claim.sub',rider_one::text,true);
  if exists(select 1 from public.roque_deliveries where order_id=order_uuid) then raise exception 'Former rider retained access'; end if;
  perform set_config('request.jwt.claim.sub',rider_two::text,true);
  if not exists(select 1 from public.roque_deliveries where order_id=order_uuid and located_at is null) then raise exception 'Previous rider location not cleared'; end if;
  perform public.set_roque_delivery_status(order_uuid,'picked_up');
  perform public.set_roque_delivery_status(order_uuid,'en_route');
  perform public.set_roque_delivery_status(order_uuid,'delivered');
  begin
    perform public.update_roque_delivery_position(order_uuid,0,0,21);
    raise exception 'Tracking continued after delivery';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$
begin
  begin
    perform 1 from public.roque_deliveries;
    raise exception 'Anonymous access to delivery data';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'Roque Track assignment, GPS, terminal states and private access checks passed.' as result;
rollback;
