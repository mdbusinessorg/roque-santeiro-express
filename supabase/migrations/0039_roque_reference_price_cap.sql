begin;

create table public.roque_price_history (
  id bigint generated always as identity primary key,
  product_id uuid references public.products(id) on delete set null,
  product_slug text not null,
  previous_price numeric not null check (previous_price > 0),
  new_price numeric not null check (new_price > 0 and new_price <> previous_price),
  reference_price numeric check (reference_price > 0),
  reference_url text,
  reason text not null,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now()
);

create index roque_price_history_product_time on public.roque_price_history (product_id, changed_at desc);
alter table public.roque_price_history enable row level security;
revoke all on public.roque_price_history from public, anon, authenticated;
grant select on public.roque_price_history to authenticated;
create policy roque_price_history_admin_read on public.roque_price_history
  for select to authenticated using ((select public.is_roque_admin()));

create function public.apply_roque_reference_price_cap() returns integer
language sql set search_path = '' as $$
  with candidates as materialized (
    select p.id, p.slug, p.price as previous_price, r.source_cost, r.source_url,
           floor(r.source_cost * 1.40 / 100) * 100 as capped_price
    from public.products p
    join public.stores s on s.id = p.store_id
    join public.roque_product_sources r on r.product_id = p.id
    where s.slug = 'roque-santeiro-express' and s.is_official and s.status = 'approved' and not s.is_demo
      and p.status = 'active' and p.price > r.source_cost * 1.40 and r.source_cost * 1.40 >= 100
    for update of p
  ), changed as (
    update public.products p set price = c.capped_price
    from candidates c
    where p.id = c.id
    returning p.id, c.slug, c.previous_price, p.price, c.source_cost, c.source_url
  ), recorded as (
    insert into public.roque_price_history (product_id, product_slug, previous_price, new_price, reference_price, reference_url, reason, changed_by)
    select id, slug, previous_price, price, source_cost, source_url, 'phase-a-reference-cap-40', auth.uid()
    from changed
    returning id
  )
  select count(*)::integer from recorded;
$$;

revoke all on function public.apply_roque_reference_price_cap() from public, anon, authenticated, service_role;

select public.apply_roque_reference_price_cap();

commit;
