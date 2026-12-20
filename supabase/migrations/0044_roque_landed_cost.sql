begin;

create table public.roque_suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) between 1 and 180),
  status text not null default 'unverified' check (status in ('unverified','verified','suspended')),
  contact text, location text, reliability text, verified_at date,
  check (status <> 'verified' or verified_at is not null)
);
create table public.roque_category_margins (
  category_id uuid primary key references public.categories on delete cascade,
  target_margin numeric not null check (target_margin >= 0 and target_margin < 1)
);
create table public.roque_product_costs (
  product_id uuid primary key references public.products on delete cascade,
  supplier_id uuid not null references public.roque_suppliers,
  supplier_sku text not null check (length(btrim(supplier_sku)) between 1 and 120),
  supplier_cost numeric(14,2) not null check (supplier_cost > 0),
  logistics numeric(14,2) not null default 0 check (logistics >= 0),
  taxes numeric(14,2) not null default 0 check (taxes >= 0),
  packaging numeric(14,2) not null default 0 check (packaging >= 0),
  payment_fees numeric(14,2) not null default 0 check (payment_fees >= 0),
  operating_costs numeric(14,2) not null default 0 check (operating_costs >= 0),
  returns_allowance numeric(14,2) not null default 0 check (returns_allowance >= 0),
  total_cost numeric generated always as (supplier_cost+logistics+taxes+packaging+payment_fees+operating_costs+returns_allowance) stored,
  target_margin numeric check (target_margin >= 0 and target_margin < 1),
  availability text not null default 'unknown' check (availability in ('unknown','in_stock','preorder','unavailable')),
  moq int not null default 1 check (moq > 0),
  lead_days int check (lead_days >= 0),
  checked_at date,
  approved_price numeric(14,2) check (approved_price > 0),
  exception_reason text,
  approved_by uuid references auth.users,
  updated_at timestamptz not null default now(),
  check ((approved_price is null and exception_reason is null and approved_by is null) or
    (approved_price is not null and nullif(btrim(exception_reason),'') is not null and approved_by is not null))
);
create table public.roque_competitor_offers (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products on delete cascade,
  retailer text not null check (length(btrim(retailer)) between 1 and 180),
  source_url text not null check (source_url ~ '^https://'),
  price numeric(14,2) not null check (price > 0),
  checked_at date not null,
  unique(product_id,source_url,checked_at)
);

do $$
declare t text;
begin
  foreach t in array array['roque_suppliers','roque_category_margins','roque_product_costs','roque_competitor_offers'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy staff_read on public.%I for select to authenticated using ((select public.is_roque_admin()))',t);
  end loop;
end $$;
grant insert, update on public.roque_suppliers to authenticated;
create policy supplier_insert on public.roque_suppliers for insert to authenticated with check ((select public.is_roque_admin()));
create policy supplier_update on public.roque_suppliers for update to authenticated using ((select public.is_roque_admin())) with check ((select public.is_roque_admin()));
grant insert on public.roque_competitor_offers to authenticated;
create policy competitor_insert on public.roque_competitor_offers for insert to authenticated with check (
  (select public.is_roque_admin()) and exists (select 1 from public.products p join public.stores s on s.id=p.store_id
  where p.id=product_id and s.is_official and s.slug='roque-santeiro-express')
);

create function public.roque_min_selling_price(p_cost numeric, p_margin numeric) returns numeric
language sql immutable strict set search_path = '' as $$
  select ceil(p_cost / (1-p_margin) * 100) / 100;
$$;

create function public.check_roque_profitable(p public.products) returns void
language plpgsql security definer set search_path = '' as $$
declare cost record; minimum numeric;
begin
  if p.status <> 'active' then return; end if;
  select c.*, coalesce(c.target_margin,m.target_margin,0.25) as margin into cost
  from public.roque_product_costs c left join public.roque_category_margins m on m.category_id=p.category_id
  where c.product_id=p.id;
  if not found then return; end if;
  minimum := public.roque_min_selling_price(cost.total_cost,cost.margin);
  if (p.price < minimum and p.price is distinct from cost.approved_price) or exists (
    select 1 from jsonb_array_elements(p.variants) v where (v->>'price')::numeric < minimum
      and (v->>'price')::numeric is distinct from cost.approved_price
  ) then raise exception 'Preço inferior ao mínimo rentável (% Kz).', minimum using errcode='23514'; end if;
end $$;
revoke all on function public.check_roque_profitable(public.products) from public, anon, authenticated;

create function public.guard_roque_product_price() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.stores s where s.id=new.store_id and s.is_official and s.slug='roque-santeiro-express') then return new; end if;
  perform public.check_roque_profitable(new);
  if tg_op='UPDATE' and old.price > 0 and new.price > 0 and new.price is distinct from old.price then
    insert into public.roque_price_history(product_id,product_slug,previous_price,new_price,reason,changed_by)
      values(new.id,new.slug,old.price,new.price,coalesce((select 'Excepção: ' || c.exception_reason from public.roque_product_costs c
        where c.product_id=new.id and c.approved_price=new.price),'Alteração de preço'),auth.uid());
  end if;
  return new;
end $$;
create trigger roque_product_price_guard before update of price,status,category_id,variants on public.products
  for each row execute function public.guard_roque_product_price();

create function public.save_roque_landed_cost(p_product uuid, p_terms jsonb, p_price numeric, p_publish boolean, p_exception text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare terms public.roque_product_costs;
begin
  if not public.is_roque_admin() then raise exception 'Sem permissão' using errcode='42501'; end if;
  perform 1 from public.products p join public.stores s on s.id=p.store_id
    where p.id=p_product and s.slug='roque-santeiro-express' and s.is_official for update of p;
  if not found then raise exception 'Produto Roque não encontrado'; end if;
  if p_price is null or p_price <= 0 then raise exception 'Preço inválido'; end if;
  terms := jsonb_populate_record(null::public.roque_product_costs,p_terms);
  insert into public.roque_product_costs(product_id,supplier_id,supplier_sku,supplier_cost,logistics,taxes,packaging,
    payment_fees,operating_costs,returns_allowance,target_margin,availability,moq,lead_days,checked_at,approved_price,exception_reason,approved_by)
  values(p_product,terms.supplier_id,terms.supplier_sku,terms.supplier_cost,coalesce(terms.logistics,0),coalesce(terms.taxes,0),
    coalesce(terms.packaging,0),coalesce(terms.payment_fees,0),coalesce(terms.operating_costs,0),coalesce(terms.returns_allowance,0),
    terms.target_margin,coalesce(terms.availability,'unknown'),coalesce(terms.moq,1),terms.lead_days,terms.checked_at,
    case when nullif(btrim(p_exception),'') is not null then p_price end,nullif(btrim(p_exception),''),case when nullif(btrim(p_exception),'') is not null then auth.uid() end)
  on conflict(product_id) do update set supplier_id=excluded.supplier_id,supplier_sku=excluded.supplier_sku,supplier_cost=excluded.supplier_cost,
    logistics=excluded.logistics,taxes=excluded.taxes,packaging=excluded.packaging,payment_fees=excluded.payment_fees,
    operating_costs=excluded.operating_costs,returns_allowance=excluded.returns_allowance,target_margin=excluded.target_margin,
    availability=excluded.availability,moq=excluded.moq,lead_days=excluded.lead_days,checked_at=excluded.checked_at,
    approved_price=excluded.approved_price,exception_reason=excluded.exception_reason,approved_by=excluded.approved_by,updated_at=now();
  update public.products set price=p_price,status=case when p_publish then 'active' else 'draft' end where id=p_product;
end $$;

create function public.save_roque_category_margin(p_category uuid, p_target_margin numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare p public.products;
begin
  if not public.is_roque_admin() then raise exception 'Sem permissão' using errcode='42501'; end if;
  perform 1 from public.categories where id=p_category for update;
  if not found then raise exception 'Categoria não encontrada'; end if;
  perform 1 from public.products where category_id=p_category order by id for update;
  if p_target_margin is null then delete from public.roque_category_margins where category_id=p_category;
  else insert into public.roque_category_margins values(p_category,p_target_margin)
    on conflict(category_id) do update set target_margin=excluded.target_margin;
  end if;
  for p in select p0.* from public.products p0 join public.roque_product_costs c on c.product_id=p0.id
    where p0.category_id=p_category and p0.status='active'
  loop perform public.check_roque_profitable(p); end loop;
end $$;
revoke all on function public.save_roque_landed_cost(uuid,jsonb,numeric,boolean,text), public.save_roque_category_margin(uuid,numeric) from public, anon;
grant execute on function public.save_roque_landed_cost(uuid,jsonb,numeric,boolean,text), public.save_roque_category_margin(uuid,numeric) to authenticated;

commit;
