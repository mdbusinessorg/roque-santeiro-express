begin;

create table public.roque_product_sources (
  product_id uuid primary key references public.products(id) on delete cascade,
  source_url text not null unique check (source_url ~ '^https://'),
  source_cost numeric(14,2) not null check (source_cost > 0),
  imported_at timestamptz not null default now()
);
alter table public.roque_product_sources enable row level security;
revoke all on public.roque_product_sources from public, anon, authenticated;
grant select on public.roque_product_sources to authenticated;
create policy roque_product_sources_read on public.roque_product_sources for select to authenticated using (
  exists(select 1 from public.profiles where id = auth.uid() and role = 'super_admin')
);

create function public.import_roque_products(p_products jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  category uuid;
  product_id uuid;
  item jsonb;
  inserted integer := 0;
begin
  select s.id into strict target from public.stores s
    join auth.users u on u.id = s.owner_id
    where s.is_official and s.status = 'approved' and lower(u.email) = 'matiasdomingos70@gmail.com';
  for item in select value from jsonb_array_elements(p_products) loop
    if exists (select 1 from public.roque_product_sources where source_url = item->>'source') then
      continue;
    end if;
    category := null;
    if item->>'category' is not null then
      select id into strict category from public.categories where slug = item->>'category';
    end if;
    insert into public.products(store_id, category_id, slug, name, description, price, stock, images, status)
    values (
      target, category, item->>'slug', item->>'name', item->>'description',
      (item->>'price')::numeric, (item->>'stock')::integer,
      array(select jsonb_array_elements_text(item->'images')),
      case when (item->>'stock')::integer > 0 then 'active' else 'draft' end
    ) returning id into product_id;
    insert into public.roque_product_sources(product_id, source_url, source_cost)
      values (product_id, item->>'source', (item->>'cost')::numeric);
    inserted := inserted + 1;
  end loop;
  return inserted;
end;
$$;

revoke all on function public.import_roque_products(jsonb) from public, anon, authenticated;
grant execute on function public.import_roque_products(jsonb) to service_role;

commit;
