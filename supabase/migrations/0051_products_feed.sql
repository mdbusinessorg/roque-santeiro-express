-- Feed predefinido do catálogo: baratos primeiro mas variados.
-- Intercala categorias (round-robin): o mais barato de cada categoria primeiro,
-- depois o segundo mais barato de cada uma, etc. Produtos do admin mantêm-se no topo.
create or replace function products_feed_ids(
  p_category uuid default null,
  p_store uuid default null,
  p_store_slug text default null,
  p_deals boolean default false,
  p_featured boolean default false,
  p_sponsored boolean default false,
  p_audience text default null,
  p_store_type text default null,
  p_no_services boolean default false,
  p_min numeric default null,
  p_max numeric default null,
  p_limit int default 20,
  p_offset int default 0
)
returns table(id uuid, pos bigint, total bigint)
language sql stable
as $$
  with filtered as (
    select p.id, p.category_id, p.price, p.admin_pinned_at
    from products p
    join stores s on s.id = p.store_id
    where p.status = 'active'
      and s.status = 'approved'
      and (p_category is null or p.category_id = p_category)
      and (p_store is null or p.store_id = p_store)
      and (p_store_slug is null or s.slug = p_store_slug)
      and (not p_deals or p.compare_at_price is not null)
      and (not p_featured or p.featured)
      and (not p_sponsored or p.sponsored)
      and (p_audience is null or p.audience = p_audience)
      and (p_store_type is null or s.store_type = p_store_type)
      and (not p_no_services or s.store_type not in ('comida', 'supermercado', 'farmacia', 'servicos'))
      and (p_min is null or p.price >= p_min)
      and (p_max is null or p.price <= p_max)
  ),
  ranked as (
    select f.*,
      row_number() over (
        partition by f.category_id
        order by (f.admin_pinned_at is not null) desc, f.price asc, f.id
      ) as cat_pos
    from filtered f
  )
  select r.id,
    row_number() over (
      order by (r.admin_pinned_at is not null) desc, r.cat_pos asc, r.price asc, r.id
    ) as pos,
    count(*) over () as total
  from ranked r
  order by pos
  limit p_limit
  offset p_offset
$$;
