begin;

alter table public.customer_interactions drop constraint customer_interactions_kind_check;
alter table public.customer_interactions add constraint customer_interactions_kind_check
  check (kind in ('view','click','cart','wishlist','purchase','search','rec_impression','rec_click'));
alter table public.customer_interactions add column view_session uuid;
create unique index customer_interactions_view_session on public.customer_interactions(product_id, view_session)
  where kind = 'view' and view_session is not null;
create index if not exists wishlists_by_product on public.wishlists(product_id);
create index if not exists customer_interactions_by_product_kind on public.customer_interactions(product_id, kind);

create or replace function public.log_interactions(p_anon text, p_events jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.customer_interactions(user_id,anon_id,kind,product_id,category_id,query,context,view_session)
  select auth.uid(),left(p_anon,64),e->>'kind',nullif(e->>'product_id','')::uuid,nullif(e->>'category_id','')::uuid,
    left(e->>'query',120),left(e->>'context',40),case when e->>'kind' = 'view' then nullif(e->>'view_session','')::uuid end
  from jsonb_array_elements(p_events) with ordinality t(e,i)
  where i <= 20 and e->>'kind' in ('view','click','cart','wishlist','search','rec_impression','rec_click')
    and (nullif(e->>'product_id','') is null or exists (select 1 from public.products where id = (e->>'product_id')::uuid))
  on conflict (product_id,view_session) where kind = 'view' and view_session is not null do nothing;
$$;

create function public.product_engagement_counts(p_product uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('views',count(*) filter (where kind = 'view'),
    'clicks',count(*) filter (where kind = 'click'),'carts',count(*) filter (where kind = 'cart'),
    'wishlists',(select count(*) from public.wishlists where product_id = p_product))
  from public.customer_interactions where product_id = p_product;
$$;
revoke all on function public.product_engagement_counts(uuid) from public, anon, authenticated;

create or replace function public.product_engagement(p_product uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.product_engagement_counts(p.id)
  from public.products p join public.stores s on s.id = p.store_id
  where p.id = p_product and p.status = 'active' and s.status = 'approved';
$$;

create or replace function public.store_product_stats(p_store uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.stores where id = p_store and owner_id = auth.uid())
    and not public.is_admin() then raise exception 'Sem permissão'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('product_id',p.id) || public.product_engagement_counts(p.id) order by p.created_at desc),'[]')
    from public.products p where p.store_id = p_store);
end $$;

commit;
