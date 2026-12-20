begin;
do $$
declare
  administrator uuid := gen_random_uuid(); outsider uuid := gen_random_uuid();
  s uuid; p uuid; other_store uuid; other_product uuid; c uuid; supplier uuid; terms jsonb;
begin
  insert into auth.users(id,email) values (administrator,'pricing-admin@example.invalid'),(outsider,'pricing-outsider@example.invalid');
  update public.profiles set role='super_admin' where id=administrator;
  insert into public.stores(slug,name,status,is_official) values ('roque-santeiro-express','Roque','approved',true) returning id into s;
  insert into public.stores(slug,name,status) values ('pricing-other','Fixture','approved') returning id into other_store;
  insert into public.categories(slug,name) values ('pricing-test','Test pricing') returning id into c;
  insert into public.products(store_id,category_id,slug,name,price,stock,status)
    values (s,c,'pricing-product','Fixture',200,1,'active') returning id into p;
  insert into public.products(store_id,category_id,slug,name,price,stock,status)
    values (other_store,c,'pricing-other','Other fixture',10,1,'active') returning id into other_product;
  insert into public.roque_suppliers(name) values ('Test source') returning id into supplier;
  terms := jsonb_build_object('supplier_id',supplier,'supplier_sku','A1','supplier_cost',100,'logistics',10,'taxes',5,'packaging',5,
    'payment_fees',5,'operating_costs',5,'returns_allowance',5);
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  begin
    perform public.save_roque_landed_cost(p,terms,200,true);
    raise exception 'Unauthorized cost write';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',administrator::text,true);
  perform public.save_roque_category_margin(c,0.30);
  perform public.save_roque_landed_cost(p,terms,193,true);
  if not exists (select 1 from public.roque_product_costs where product_id=p and total_cost=135)
    or public.roque_min_selling_price(135,0.30) <> 192.86 then raise exception 'Incorrect landed cost'; end if;
  begin
    update public.products set price=192.85 where id=p;
    raise exception 'Below-floor change allowed';
  exception when check_violation then null; end;
  begin
    perform public.save_roque_category_margin(c,0.50);
    raise exception 'Category margin skipped enforcement';
  exception when check_violation then null; end;
  perform public.save_roque_landed_cost(p,terms,185,true,'Approved test discount');
  if not exists (select 1 from public.roque_price_history where product_id=p and previous_price=193 and new_price=185
    and changed_by=administrator and reason like '%Approved test discount%') then raise exception 'No price history'; end if;
  begin
    perform public.save_roque_landed_cost(other_product,terms,193,true);
    raise exception 'Cross-store cost write allowed';
  exception when raise_exception then
    if sqlerrm <> 'Produto Roque não encontrado' then raise; end if;
  end;
end $$;
select 'Landed-cost formula, publication guard, exceptions, history, and store isolation passed.' as result;
rollback;
