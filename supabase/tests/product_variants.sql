begin;

do $$
declare
  customer uuid := gen_random_uuid(); seller uuid := gen_random_uuid(); shop uuid; product uuid;
  small uuid := gen_random_uuid(); large uuid := gen_random_uuid(); order_id_out uuid; sub uuid; intent uuid;
  items jsonb; payload jsonb;
begin
  insert into auth.users(id,email) values (customer,'variant-buyer@example.invalid'),(seller,'variant-seller@example.invalid');
  insert into public.stores(slug,name,status,owner_id) values ('variant-fixture','Variant fixture','approved',seller) returning id into shop;
  insert into public.products(store_id,slug,name,price,stock,images,variants)
  values (shop,'variant-fixture','Variant fixture',100,0,array['cover','alt'],jsonb_build_array(
    jsonb_build_object('id',small,'size','S','color','Preto','stock',1,'price',120,'image','alt'),
    jsonb_build_object('id',large,'size','L','stock',3)
  )) returning id into product;
  perform set_config('request.jwt.claim.sub',customer::text,true);
  payload := jsonb_build_array(jsonb_build_object('product_id',product,'quantity',1));
  begin
    perform public.place_order(payload,'Test','900000000','{}','transfer');
    raise exception 'Checkout accepted a missing choice';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.register_whatsapp_purchase(payload);
    raise exception 'WhatsApp accepted a missing choice';
  exception when invalid_parameter_value then null; end;
  items := jsonb_build_array(jsonb_build_object('product_id',product,'variant_id',small,'quantity',1),
    jsonb_build_object('product_id',product,'variant_id',large,'quantity',2));
  intent := public.register_whatsapp_purchase(items);
  if not exists (select 1 from public.whatsapp_purchase_intents where id=intent and subtotal=320 and status='pending'
    and whatsapp_purchase_intents.items @> '[{"size":"S","color":"Preto"}]') then raise exception 'WhatsApp variant snapshot incorrect'; end if;
  order_id_out := (public.place_order_once(gen_random_uuid(),items,'Test','900000000','{}','transfer','{}',null)->>'id')::uuid;
  select id into strict sub from public.sub_orders where order_id=order_id_out;
  if (select count(*) from public.order_items where order_id=order_id_out) <> 2 or
     not exists (select 1 from public.order_items where order_id=order_id_out and variant_id=small and variant_size='S'
       and variant_color='Preto' and unit_price=120 and image='alt' and variant_stock_reserved and not stock_reserved)
     or (select stock from public.products where id=product) <> 0
     or (select variants->0->>'stock' from public.products where id=product) <> '0'
  then raise exception 'Variant order price, image, options or allocation incorrect'; end if;
  perform set_config('request.jwt.claim.sub',seller::text,true);
  perform public.set_sub_order_status(sub,'cancelled');
  perform public.set_sub_order_status(sub,'cancelled');
  if not exists(select 1 from public.products where id=product and sold_count=0 and stock=0
    and variants->0->>'stock'='1' and variants->1->>'stock'='3')
  then raise exception 'Variant cancellation did not restore stock exactly once'; end if;
end $$;

select 'Product variant checkout, stock, cancellation and WhatsApp checks passed.' as result;
rollback;
