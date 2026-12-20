begin;

do $$
declare
  customer uuid := gen_random_uuid();
  shop_a uuid;
  shop_b uuid;
  product_a uuid;
  product_b uuid;
  request uuid := gen_random_uuid();
  items jsonb;
  result jsonb;
  placed_id uuid;
begin
  insert into auth.users(id, email) values (customer, 'delivery@example.invalid');
  insert into public.stores(slug, name, status) values ('delivery-test-a', 'Test store A', 'approved') returning id into shop_a;
  insert into public.stores(slug, name, status) values ('delivery-test-b', 'Test store B', 'approved') returning id into shop_b;
  insert into public.products(store_id, slug, name, price, stock) values (shop_a, 'delivery-product-a', 'Test product A', 1000, 3) returning id into product_a;
  insert into public.products(store_id, slug, name, price, stock) values (shop_b, 'delivery-product-b', 'Test product B', 2000, 3) returning id into product_b;
  insert into public.settings(key, value)
    values ('shipping', '{"rse":2500,"seller":1500,"zones":{"Luanda":0,"Benguela":5000}}')
    on conflict (key) do update set value = excluded.value;
  perform set_config('request.jwt.claim.sub', customer::text, true);
  items := jsonb_build_array(jsonb_build_object('product_id', product_a, 'quantity', 1),
    jsonb_build_object('product_id', product_b, 'quantity', 1));
  result := public.place_order_once(request, items, 'Test customer', '900000000', '{"province":"Benguela"}',
    'transfer', jsonb_build_object(shop_a::text, 'seller', shop_b::text, 'pickup'), null);
  placed_id := (result->>'id')::uuid;
  if not exists (select 1 from public.orders o where o.id = placed_id and o.shipping_total = 5000
    and o.total = 8000 and o.shipping_consolidated)
    or (select count(*) from public.sub_orders s where s.order_id = placed_id and s.delivery_method = 'rse') <> 2
    or (select array_agg(shipping_fee order by shipping_fee) from public.sub_orders s where s.order_id = placed_id)
      is distinct from array[0, 5000]::numeric[] then
    raise exception 'Expected a single destination fee, allocated to just one of two sub-orders.';
  end if;
  result := public.place_order(items, 'Test customer', '900000000', '{"province":"Luanda"}', 'transfer', '{}', null);
  if (result->>'total')::numeric is distinct from 3000 then
    raise exception 'A free zone must not fall back to the general rate.';
  end if;
end $$;

select 'Consolidated delivery checks passed.' as result;
rollback;
