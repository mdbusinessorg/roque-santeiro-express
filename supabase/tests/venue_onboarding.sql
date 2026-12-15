begin;

do $$
declare
  applicant uuid := gen_random_uuid();
  admin_id uuid := gen_random_uuid();
  venue uuid;
  service_key uuid;
  cover text := 'https://jaoisizjlupbkqiepysm.supabase.co/storage/v1/object/public/media/' || applicant || '/espacos/' || repeat('a',64) || '.jpg';
  details jsonb;
  service jsonb := '[{"name":"Serviço teste","category":"barbearia","price":3500,"description":"Descrição teste","duration_minutes":45}]';
begin
  insert into auth.users(id,email) values (applicant, applicant || '@venue-test.invalid'), (admin_id, admin_id || '@venue-test.invalid');
  update public.profiles set role = 'super_admin' where id = admin_id;
  details := jsonb_build_object('slug', 'venue-test-' || applicant, 'name', 'Espaço de teste', 'venue_type', 'barbearia',
    'whatsapp', '244900000000', 'province', 'Luanda', 'city', 'Luanda', 'address', 'Rua de teste',
    'banner_url', cover, 'opening_days', array[7], 'opening_from', '11:00', 'opening_until', '13:00',
    'status', 'approved', 'owner_id', admin_id);
  perform set_config('request.jwt.claim.sub', applicant::text, true);
  execute 'set local role authenticated';
  begin
    insert into public.stores(slug, name, store_type) values ('venue-direct-' || applicant, 'Directo', 'servicos');
    raise exception 'Applicant bypassed the venue RPC';
  exception when insufficient_privilege then null;
  end;
  venue := public.submit_service_venue(details, service);
  update public.stores set status = 'approved' where id = venue;
  if not exists(select 1 from public.stores where id = venue and status = 'pending' and owner_id = applicant) then
    raise exception 'Venue RPC or RLS allowed applicant approval/ownership override';
  end if;
  if exists(select 1 from public.services where store_id = venue) then raise exception 'Applicant can read unpublished services'; end if;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  select id into strict service_key from public.services where store_id = venue and not active and application_pending;
  if exists(select 1 from public.service_slots where service_id = service_key) then raise exception 'Slots before approval'; end if;
  perform public.admin_set_store_status(venue, 'approved');
  if not exists(select 1 from public.services where id = service_key and active and auto_slots and not application_pending) then raise exception 'Service not published'; end if;
  if not exists(select 1 from public.list_available_service_slots(service_key)) then raise exception 'No slots were generated'; end if;
  if exists(select 1 from public.service_slots s where s.service_id = service_key and
    (extract(isodow from s.starts_at at time zone 'Africa/Luanda') <> 7 or
     (s.starts_at at time zone 'Africa/Luanda')::time < time '11:00' or
     (s.ends_at at time zone 'Africa/Luanda')::time > time '13:00')) then raise exception 'Slots do not respect custom hours'; end if;
  perform public.admin_set_store_status(venue, 'suspended');
  if exists(select 1 from public.list_available_service_slots(service_key)) then raise exception 'Suspended venue still bookable'; end if;
  perform public.admin_set_store_status(venue, 'approved');
  if not exists(select 1 from public.list_available_service_slots(service_key)) then raise exception 'Reactivated venue not bookable'; end if;
  raise notice 'Venue application, admin approval, custom slots and reversible suspension passed.';
end
$$;

rollback;
