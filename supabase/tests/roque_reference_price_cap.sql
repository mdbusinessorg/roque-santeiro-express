begin;

do $$
declare
  official_id uuid;
  partner_id uuid;
  capped_id uuid;
  unaffected_id uuid;
  inactive_id uuid;
  partner_product_id uuid;
begin
  insert into public.stores(slug, name, status, is_official)
    values ('roque-santeiro-express', 'Roque', 'approved', true)
    on conflict (slug) do nothing;
  select id into strict official_id from public.stores where slug = 'roque-santeiro-express';
  insert into public.stores(slug, name, status)
    values ('test-cap-partner', 'Partner', 'approved') returning id into partner_id;

  insert into public.products(store_id, slug, name, price, status)
    values (official_id, 'test-cap-target', 'Target', 1500, 'active') returning id into capped_id;
  insert into public.products(store_id, slug, name, price, status)
    values (official_id, 'test-cap-below', 'Below', 1200, 'active') returning id into unaffected_id;
  insert into public.products(store_id, slug, name, price, status)
    values (official_id, 'test-cap-inactive', 'Inactive', 1500, 'draft') returning id into inactive_id;
  insert into public.products(store_id, slug, name, price, status)
    values (partner_id, 'test-cap-other-store', 'Other store', 1500, 'active') returning id into partner_product_id;
  insert into public.roque_product_sources(product_id, source_cost, source_url)
    values (capped_id, 956.90, 'https://example.test/target'),
           (unaffected_id, 956.90, 'https://example.test/below'),
           (inactive_id, 956.90, 'https://example.test/inactive'),
           (partner_product_id, 956.90, 'https://example.test/partner');

  perform public.apply_roque_reference_price_cap();
  if (select price from public.products where id = capped_id) <> 1300
     or (select price from public.products where id = unaffected_id) <> 1200
     or exists (select 1 from public.products where id in (inactive_id, partner_product_id) and price <> 1500)
     or not exists (select 1 from public.roque_price_history where product_id = capped_id
       and previous_price = 1500 and new_price = 1300 and reference_price = 956.90)
     or exists (select 1 from public.roque_price_history where product_id in (unaffected_id, inactive_id, partner_product_id)) then
    raise exception 'Unexpected price-cap result or audit history';
  end if;
  if public.apply_roque_reference_price_cap() <> 0 then
    raise exception 'Price cap is not idempotent';
  end if;
  if has_function_privilege('authenticated', 'public.apply_roque_reference_price_cap()', 'execute')
     or has_table_privilege('anon', 'public.roque_price_history', 'select') then
    raise exception 'Price cap or audit exposed to unauthorised users';
  end if;
end $$;

rollback;
