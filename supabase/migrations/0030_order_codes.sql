begin;

alter table public.orders add column code text unique;

create function public.generate_order_code()
returns text
language plpgsql volatile security definer
set search_path = public
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  candidate text;
  i integer;
  attempt integer;
begin
  for attempt in 1..50 loop
    candidate := 'RS-';
    for i in 1..6 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
    end loop;
    if pg_try_advisory_xact_lock(hashtextextended(candidate, 308017))
      and not exists (select 1 from public.orders where code = candidate) then
      return candidate;
    end if;
  end loop;
  raise exception 'Unable to allocate order code';
end;
$$;
revoke all on function public.generate_order_code() from public;
grant execute on function public.generate_order_code() to authenticated, service_role;

do $$
declare target uuid;
begin
  for target in select id from public.orders where code is null loop
    update public.orders set code = public.generate_order_code() where id = target;
  end loop;
end;
$$;

alter table public.orders
  alter column code set default public.generate_order_code(),
  alter column code set not null,
  add constraint order_code_format check (code ~ '^RS-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$');

alter table public.partner_commissions add column order_code text;
update public.partner_commissions c set order_code = o.code from public.orders o where c.order_id = o.id;
alter table public.partner_commissions alter column order_code set not null;

create function public.set_partner_commission_order_code()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  select code into new.order_code from public.orders where id = new.order_id;
  return new;
end;
$$;
revoke all on function public.set_partner_commission_order_code() from public;
create trigger partner_commission_order_code before insert on public.partner_commissions
for each row execute function public.set_partner_commission_order_code();

create function public.track_order_reference(p_reference text, p_phone text)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  ref text := upper(btrim(coalesce(p_reference, '')));
  phone_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  o public.orders;
begin
  if length(phone_digits) < 9 then return null; end if;
  if ref ~ '^RS-?[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$' then
    select * into o from public.orders
      where code = 'RS-' || right(ref, 6)
        and right(regexp_replace(contact_phone, '\D', '', 'g'), 9) = right(phone_digits, 9);
  elsif ref ~ '^(RSE|#)?[0-9]{1,18}$' then
    select * into o from public.orders
      where number = regexp_replace(ref, '^(RSE|#)', '')::bigint
        and right(regexp_replace(contact_phone, '\D', '', 'g'), 9) = right(phone_digits, 9);
  end if;
  if o.id is null then return null; end if;
  return jsonb_build_object('code', o.code, 'created_at', o.created_at, 'payment_status', o.payment_status,
    'subs', (select jsonb_agg(jsonb_build_object('id', so.id, 'store', s.name, 'status', so.status,
      'carrier', so.carrier, 'tracking_code', so.tracking_code, 'estimated_delivery', so.estimated_delivery,
      'events', (select jsonb_agg(jsonb_build_object('status', e.status, 'note', e.note, 'created_at', e.created_at)
        order by e.created_at) from public.sub_order_events e where e.sub_order_id = so.id)))
      from public.sub_orders so join public.stores s on s.id = so.store_id where so.order_id = o.id));
end;
$$;
revoke all on function public.track_order_reference(text,text) from public;
grant execute on function public.track_order_reference(text,text) to anon, authenticated;

create function public.admin_payment_metrics()
returns jsonb
language plpgsql stable security invoker
set search_path = public
as $$
declare
  month_start timestamp := date_trunc('month', now() at time zone 'Africa/Luanda');
  result jsonb;
begin
  if not public.is_admin() then raise exception 'Sem permissão'; end if;
  with paid as (
    select l.order_id, min(l.created_at) as confirmed_at, sum(l.amount) as received
    from public.ledger_entries l
    where l.entry_type = 'payment_received' and l.account = 'platform_cash'
      and l.created_at >= ((month_start - interval '5 months') at time zone 'Africa/Luanda')
    group by l.order_id
  ), monthly as (
    select month, coalesce(sum(p.received), 0) as received
    from generate_series(month_start - interval '5 months', month_start, interval '1 month') month
    left join paid p on date_trunc('month', p.confirmed_at at time zone 'Africa/Luanda') = month
    group by month
  )
  select jsonb_build_object(
    'pending', (select count(*) from public.orders where payment_status in ('pending','awaiting_confirmation')),
    'pending_amount', (select coalesce(sum(total),0) from public.orders where payment_status in ('pending','awaiting_confirmation')),
    'paid_month', count(*),
    'average_hours', avg(extract(epoch from (p.confirmed_at - o.created_at)) / 3600),
    'monthly', (select jsonb_agg(jsonb_build_object('month', to_char(month, 'YYYY-MM'), 'received', received) order by month) from monthly))
  into result
  from paid p join public.orders o on o.id = p.order_id
  where p.confirmed_at >= (month_start at time zone 'Africa/Luanda');
  return result;
end;
$$;
revoke all on function public.admin_payment_metrics() from public;
grant execute on function public.admin_payment_metrics() to authenticated;

commit;
