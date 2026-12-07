begin;

insert into auth.users(id, email) values
  ('10000000-0000-0000-0000-000000000001', 'roque-owner@example.invalid'),
  ('10000000-0000-0000-0000-000000000002', 'roque-manager@example.invalid');
update public.profiles set role = 'super_admin' where id = '10000000-0000-0000-0000-000000000002';

insert into public.stores(id, owner_id, slug, name, status) values
  ('10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'test-roque-management', 'Original shop name', 'approved');
insert into public.products(id, store_id, slug, name, price, stock) values
  ('10000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000003', 'test-roque-management-product', 'Product', 100, 1);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
do $$
begin
  update public.stores set name = 'Changed by owner' where slug = 'test-roque-management';
  if found then raise exception 'The original owner could update an approved store'; end if;
  update public.products set stock = 9 where slug = 'test-roque-management-product';
  if found then raise exception 'The original owner could update stock'; end if;
  if exists(select 1 from public.my_store_ids()) then raise exception 'The original owner retains store operations access'; end if;
  if public.is_store_owner('10000000-0000-0000-0000-000000000003') then raise exception 'The original owner retains access to seller chat'; end if;
end $$;

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
do $$
begin
  update public.products set stock = 2 where slug = 'test-roque-management-product';
  if not found then raise exception 'Roque could not manage stock in a shop owned by another user'; end if;
  perform public.admin_set_store_status('10000000-0000-0000-0000-000000000003', 'suspended');
end $$;

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
begin
  if exists(select 1 from public.stores where slug = 'test-roque-management') then raise exception 'Suspended store is visible'; end if;
  if exists(select 1 from public.products where slug = 'test-roque-management-product') then raise exception 'Product in suspended store is visible'; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
select public.admin_set_store_status('10000000-0000-0000-0000-000000000003', 'approved');
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
begin
  if not exists(select 1 from public.products where slug = 'test-roque-management-product' and stock = 2) then
    raise exception 'A reactivated shop did not retain its catalogue';
  end if;
end $$;

select 'Roque store management checks passed.' as result;
rollback;
