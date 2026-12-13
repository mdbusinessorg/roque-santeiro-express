begin;

do $$
declare
  existing public.orders;
  created public.orders;
  sample_phone text := '923000123';
  metrics jsonb;
begin
  if exists (select 1 from public.orders where code is null or code !~ '^RS-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$') then
    raise exception 'Some existing orders have invalid codes';
  end if;
  if exists (select code from public.orders group by code having count(*) > 1) then
    raise exception 'Duplicate order codes';
  end if;

  select * into strict existing from public.orders order by created_at limit 1;
  insert into public.orders (number, customer_id, payment_method, contact_name, contact_phone)
    values (922337203685477580, existing.customer_id, 'transfer', 'Teste', sample_phone) returning * into created;
  if created.code !~ '^RS-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$'
    or (public.track_order_reference(lower(created.code), sample_phone)->>'code') is distinct from created.code
    or (public.track_order_reference('RSE' || created.number, sample_phone)->>'code') is distinct from created.code
    or public.track_order_reference(created.code, '923000124') is not null
    or public.track_order_reference(created.code, '123') is not null then
    raise exception 'Order reference lookup failed';
  end if;

  perform set_config('request.jwt.claim.sub', (select id::text from public.profiles where role = 'super_admin' limit 1), true);
  set local role authenticated;
  metrics := public.admin_payment_metrics();
  if (metrics->>'pending')::int < 1 or jsonb_array_length(metrics->'monthly') <> 6 then
    raise exception 'Payment metrics do not include expected data';
  end if;
  reset role;
end;
$$;

select 'Order codes, legacy lookup, phone verification and admin metrics passed.' as result;
rollback;
