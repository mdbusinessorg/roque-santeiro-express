begin;

update public.stores
set status = 'suspended', admin_note = 'Oculta do catálogo; pode ser reactivada pela Roque.'
where status = 'approved' and slug not in ('gilberto-aqui-tem', 'muralha-de-mortalhas', 'roque-santeiro-express');

alter policy p_store_upd on public.stores using (
  public.is_roque_admin() or (owner_id = auth.uid() and status in ('pending', 'info_requested'))
) with check (
  public.is_roque_admin() or (owner_id = auth.uid() and status in ('pending', 'info_requested'))
);
alter policy p_store_del on public.stores using (public.is_roque_admin());

alter policy p_prod_ins on public.products with check (public.is_roque_admin());
alter policy p_prod_upd on public.products using (public.is_roque_admin()) with check (public.is_roque_admin());
alter policy p_prod_del on public.products using (public.is_roque_admin());

create or replace function public.my_store_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.stores where public.is_roque_admin();
$$;

create or replace function public.my_seller_order_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select store_order.order_id from public.sub_orders store_order where public.is_roque_admin();
$$;

create or replace function public.is_store_owner(p_store uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_roque_admin() and exists(select 1 from public.stores where id = p_store);
$$;

create or replace function public.admin_set_store_status(p_store uuid, p_status text, p_note text default null, p_commission numeric default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_roque_admin() then raise exception 'Sem permissão'; end if;
  update stores set status = p_status, admin_note = p_note, commission_rate = coalesce(p_commission, commission_rate)
    where id = p_store;
  insert into audit_logs(actor_id, action, entity, entity_id, data)
    values (auth.uid(), 'store.' || p_status, 'store', p_store::text, jsonb_build_object('note', p_note, 'commission', p_commission));
end $$;

commit;
