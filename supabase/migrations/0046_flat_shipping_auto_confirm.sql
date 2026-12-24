begin;

-- Frete único de 3 800 Kz ou levantamento na loja
alter table public.orders add column if not exists delivery_method text not null default 'delivery';
alter table public.orders add column if not exists payment_declared_at timestamptz;

update public.settings
  set value = value || jsonb_build_object('flat', 3800, 'pickup_enabled', true)
  where key = 'shipping';
insert into public.settings(key, value)
  select 'shipping', jsonb_build_object('flat', 3800, 'pickup_enabled', true)
  where not exists (select 1 from public.settings where key = 'shipping');

do $migration$
declare
  checkout text := replace(pg_get_functiondef('public.place_order(jsonb,text,text,jsonb,text,jsonb,text)'::regprocedure), chr(13), '');
  fee_original constant text := $body$    v_method := 'rse';
    v_fee := case when v_sub is null then
      greatest(0, coalesce((v_fees->'zones'->>(p_address->>'province'))::numeric, (v_fees->>'rse')::numeric, 0))
      else 0 end;$body$;
  fee_new constant text := $body$    v_method := case when (p_delivery->>'method') = 'pickup' then 'pickup' else 'rse' end;
    v_fee := case when v_method = 'pickup' or v_sub is not null then 0 else
      greatest(0, coalesce((v_fees->>'flat')::numeric, 3800)) end;$body$;
  ins_original constant text := $body$  insert into orders(customer_id, status, payment_status, payment_method, contact_name, contact_phone, address, notes)
  values (v_uid, case when p_payment_method = 'cash_on_delivery' then 'pending' else 'awaiting_payment' end, 'pending',
          p_payment_method, p_contact_name, p_contact_phone, coalesce(p_address,'{}'), p_notes)
  returning id, number into v_order, v_number;$body$;
  ins_new constant text := $body$  insert into orders(customer_id, status, payment_status, payment_method, contact_name, contact_phone, address, notes, delivery_method)
  values (v_uid, case when p_payment_method = 'cash_on_delivery' then 'pending' else 'awaiting_payment' end, 'pending',
          p_payment_method, p_contact_name, p_contact_phone, coalesce(p_address,'{}'), p_notes,
          case when (p_delivery->>'method') = 'pickup' then 'pickup' else 'delivery' end)
  returning id, number into v_order, v_number;$body$;
begin
  if strpos(checkout, fee_original) = 0 or strpos(checkout, ins_original) = 0 then
    raise exception 'Unexpected place_order definition';
  end if;
  checkout := replace(checkout, fee_original, fee_new);
  checkout := replace(checkout, ins_original, ins_new);
  execute checkout;
end;
$migration$;

-- Comprovativo passa a marcar a data em que o cliente declarou o pagamento
create or replace function public.submit_payment_proof(p_order uuid, p_reference text, p_proof_url text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  update orders set payment_reference = p_reference, payment_proof_url = coalesce(p_proof_url, payment_proof_url),
    payment_status = 'awaiting_confirmation', payment_declared_at = now()
  where id = p_order and customer_id = auth.uid() and payment_status in ('pending','failed');
  if not found then raise exception 'Encomenda não encontrada'; end if;
  insert into audit_logs(actor_id, action, entity, entity_id, data)
    values (auth.uid(), 'payment.proof_submitted', 'order', p_order::text, jsonb_build_object('reference', p_reference));
end $$;

-- Rejeição manual limpa a declaração para não confirmar automaticamente
create or replace function public.admin_set_payment(p_order uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Sem permissão'; end if;
  if p_status not in ('paid','failed','refunded','partially_refunded','pending','awaiting_confirmation') then raise exception 'Estado inválido'; end if;
  update orders set payment_status = p_status,
    payment_declared_at = case when p_status in ('failed','pending') then null else payment_declared_at end,
    status = case when p_status = 'paid' and status in ('pending','awaiting_payment') then 'paid'
                  when p_status = 'refunded' then 'refunded' else status end
  where id = p_order;
  insert into audit_logs(actor_id, action, entity, entity_id) values (auth.uid(), 'payment.' || p_status, 'order', p_order::text);
end $$;

-- Confirmação automática 5 minutos depois do comprovativo, se ninguém recusou
create or replace function public.confirm_auto_payments() returns integer
language plpgsql security definer set search_path = public as $$
declare done_count integer;
begin
  update public.orders set payment_status = 'paid',
    status = case when status in ('pending','awaiting_payment') then 'paid' else status end
  where payment_status = 'awaiting_confirmation'
    and payment_declared_at is not null
    and payment_declared_at <= now() - interval '5 minutes';
  get diagnostics done_count = row_count;
  if done_count > 0 then
    insert into public.audit_logs(actor_id, action, entity, entity_id, data)
      select null, 'payment.paid_auto', 'order', id::text, jsonb_build_object('declared_at', payment_declared_at)
      from public.orders where payment_status = 'paid' and payment_declared_at is not null
        and payment_declared_at <= now() - interval '5 minutes' - interval '70 seconds'
        and not exists (select 1 from public.audit_logs a where a.action = 'payment.paid_auto' and a.entity = 'order' and a.entity_id = orders.id::text);
  end if;
  return done_count;
end $$;
revoke all on function public.confirm_auto_payments() from public, anon, authenticated;

select cron.schedule('confirm-auto-payments', '* * * * *', 'select public.confirm_auto_payments()')
  where not exists (select 1 from cron.job where jobname = 'confirm-auto-payments');

-- Atribuição automática ao único motoboy activo quando o pagamento fica confirmado
create or replace function public.auto_assign_single_rider() returns trigger
language plpgsql security definer set search_path = public as $$
declare rider uuid;
begin
  if new.payment_status is distinct from 'paid' or old.payment_status = 'paid' then return new; end if;
  if exists (select 1 from public.roque_deliveries where order_id = new.id) then return new; end if;
  select user_id into rider from public.roque_riders where active limit 2;
  if rider is null or (select count(*) from public.roque_riders where active) <> 1 then return new; end if;
  insert into public.roque_deliveries(order_id, rider_id, order_code, status)
    values (new.id, rider, new.code, 'assigned');
  insert into public.roque_delivery_events(order_id, status) values (new.id, 'assigned');
  return new;
end $$;
drop trigger if exists orders_auto_assign on public.orders;
create trigger orders_auto_assign after update of payment_status on public.orders
  for each row execute function public.auto_assign_single_rider();

-- Localização do cliente partilhada com o motoboy
alter table public.roque_deliveries add column if not exists customer_latitude double precision check (customer_latitude between -90 and 90);
alter table public.roque_deliveries add column if not exists customer_longitude double precision check (customer_longitude between -180 and 180);
alter table public.roque_deliveries add column if not exists customer_accuracy double precision;
alter table public.roque_deliveries add column if not exists customer_located_at timestamptz;

create or replace function public.share_customer_location(p_order uuid, p_lat double precision, p_lon double precision, p_accuracy double precision default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_lat is null or p_lon is null or abs(p_lat) > 90 or abs(p_lon) > 180 then raise exception 'Coordenadas inválidas'; end if;
  update public.roque_deliveries d set customer_latitude = p_lat, customer_longitude = p_lon,
    customer_accuracy = p_accuracy, customer_located_at = now()
  from public.orders o
  where o.id = p_order and o.customer_id = auth.uid() and d.order_id = p_order and d.status not in ('delivered','cancelled');
  if not found then raise exception 'Entrega não disponível para partilha' using errcode = '42501'; end if;
end $$;
revoke all on function public.share_customer_location(uuid, double precision, double precision, double precision) from public, anon;
grant execute on function public.share_customer_location(uuid, double precision, double precision, double precision) to authenticated;

-- Produtos carregados pela administração aparecem primeiro
alter table public.products add column if not exists admin_pinned_at timestamptz;

commit;
