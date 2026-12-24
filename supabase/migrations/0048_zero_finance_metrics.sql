begin;

-- Os painéis de recebido/lucro só contam movimentos depois da data em settings 'finance_zeroed_at'
create or replace function public.admin_payment_metrics() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  month_start timestamp := date_trunc('month', now() at time zone 'Africa/Luanda');
  zeroed timestamptz := coalesce((select (value #>> '{}')::timestamptz from public.settings where key = 'finance_zeroed_at'), '-infinity'::timestamptz);
  result jsonb;
begin
  if not public.is_admin() then raise exception 'Sem permissão'; end if;
  with paid as (
    select l.order_id, min(l.created_at) as confirmed_at, sum(l.amount) as received
    from public.ledger_entries l
    where l.entry_type = 'payment_received' and l.account = 'platform_cash'
      and l.created_at >= zeroed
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
end $$;

commit;
