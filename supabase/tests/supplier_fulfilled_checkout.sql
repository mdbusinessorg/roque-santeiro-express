begin;

do $$
declare
  actor uuid := gen_random_uuid();
  shop uuid;
  supplied uuid;
  local_product uuid;
  sold_out uuid;
  req uuid := gen_random_uuid();
  result jsonb;
  sub uuid;
  items jsonb;
begin
  insert into auth.users(id, email) values (actor, 'supplier-checkout@example.invalid');
  update public.profiles set role = 'super_admin' where id = actor;
  insert into public.stores(slug, name, status) values ('supplier-checkout-test', 'Supplier checkout test', 'approved') returning id into shop;
  insert into public.products(store_id, slug, name, price, stock, status, specs)
    values (shop, 'supplier-test', 'Supplied product', 1000, 0, 'active', '{"Disponibilidade":"Sob encomenda"}') returning id into supplied;
  insert into public.roque_product_sources(product_id, source_url, source_cost)
    values (supplied, 'https://example.invalid/test-supplier', 800);
  insert into public.products(store_id, slug, name, price, stock, status)
    values (shop, 'supplier-local-test', 'Local product', 2500, 3, 'active') returning id into local_product;
  insert into public.products(store_id, slug, name, price, stock, status, specs)
    values (shop, 'supplier-out-test', 'Sold out product', 1500, 0, 'active', '{"Disponibilidade":"Sob encomenda"}') returning id into sold_out;

  perform set_config('request.jwt.claim.sub', actor::text, true);
  items := jsonb_build_array(jsonb_build_object('product_id', supplied, 'quantity', 2),
                             jsonb_build_object('product_id', local_product, 'quantity', 1));
  result := public.place_order_once(req, items, 'Test', '900000000', '{}', 'transfer', '{}', null);
  if result <> public.place_order_once(req, items, 'Test', '900000000', '{}', 'transfer', '{}', null)
     or (select count(*) from public.orders where customer_id = actor) <> 1
     or (select stock from public.products where id = supplied) <> 0
     or (select stock from public.products where id = local_product) <> 2
     or not exists (select 1 from public.order_items where order_id = (result->>'id')::uuid and product_id = supplied and not stock_reserved and quantity = 2) then
    raise exception 'Supplier checkout did not preserve inventory or idempotency';
  end if;

  select id into strict sub from public.sub_orders where order_id = (result->>'id')::uuid;
  perform public.set_sub_order_status(sub, 'cancelled');
  if (select stock from public.products where id = supplied) <> 0
     or (select stock from public.products where id = local_product) <> 3
     or (select sold_count from public.products where id = supplied) <> 0 then
    raise exception 'Cancellation restored inventory that was never reserved';
  end if;

  begin
    perform public.place_order_once(gen_random_uuid(), jsonb_build_array(jsonb_build_object('product_id', sold_out)),
      'Test', '900000000', '{}', 'transfer', '{}', null);
    raise exception 'Checkout accepted a sold-out item without a supplier';
  exception when raise_exception then
    if sqlerrm not like 'Stock insuficiente%' then raise; end if;
  end;
end;
$$;

select 'Supplier checkout and cancellation checks passed.' as result;
rollback;
