begin;

do $$
declare
  customer uuid := gen_random_uuid();
  shop uuid;
  product uuid;
  request uuid := gen_random_uuid();
  first_order jsonb;
  repeat_order jsonb;
  items jsonb;
begin
  insert into auth.users(id, email) values (customer, 'checkout@example.invalid');
  insert into public.stores(slug, name, status) values ('checkout-test-store', 'Test store', 'approved') returning id into shop;
  insert into public.products(store_id, slug, name, price, stock) values (shop, 'checkout-test-product', 'Test product', 1000, 3) returning id into product;
  perform set_config('request.jwt.claim.sub', customer::text, true);
  items := jsonb_build_array(jsonb_build_object('product_id', product, 'quantity', 1));
  first_order := public.place_order_once(request, items, 'Test customer', '900000000', '{}', 'transfer', '{}', null);
  repeat_order := public.place_order_once(request, items, 'Test customer', '900000000', '{}', 'transfer', '{}', null);
  if first_order <> repeat_order or (select count(*) from public.orders where customer_id = customer) <> 1
    or (select stock from public.products where id = product) <> 2 then
    raise exception 'A checkout retry created a duplicate or consumed stock twice.';
  end if;
end $$;

select 'Checkout idempotency checks passed.' as result;
rollback;
