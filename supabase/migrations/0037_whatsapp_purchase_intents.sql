create table public.whatsapp_purchase_intents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  items jsonb not null,
  subtotal numeric not null,
  status text not null default 'pending' check (status = 'pending')
);

alter table public.whatsapp_purchase_intents enable row level security;
revoke all on public.whatsapp_purchase_intents from public, anon, authenticated;
grant select on public.whatsapp_purchase_intents to authenticated;
create policy whatsapp_intents_admin_read on public.whatsapp_purchase_intents
  for select to authenticated using ((select public.is_roque_admin()));
create index whatsapp_purchase_intents_recent on public.whatsapp_purchase_intents (created_at desc);

create function public.register_whatsapp_purchase(p_items jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_items jsonb;
  v_subtotal numeric;
  v_count integer;
  v_id uuid;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Carrinho inválido' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) not between 1 and 40 then
    raise exception 'Carrinho inválido' using errcode = '22023';
  end if;

  select jsonb_agg(jsonb_build_object('name', p.name, 'quantity', i.quantity, 'price', p.price) order by p.name),
         sum(p.price * i.quantity), count(distinct p.id)
    into v_items, v_subtotal, v_count
    from jsonb_to_recordset(p_items) as i(product_id uuid, quantity integer)
    join public.products p on p.id = i.product_id and p.status = 'active'
    join public.stores s on s.id = p.store_id and s.status = 'approved'
   where i.quantity between 1 and 999;
  if v_count <> jsonb_array_length(p_items) then
    raise exception 'Carrinho inválido' using errcode = '22023';
  end if;
  insert into public.whatsapp_purchase_intents (items, subtotal) values (v_items, v_subtotal) returning id into v_id;
  return v_id;
end $$;

revoke all on function public.register_whatsapp_purchase(jsonb) from public;
grant execute on function public.register_whatsapp_purchase(jsonb) to anon, authenticated;
