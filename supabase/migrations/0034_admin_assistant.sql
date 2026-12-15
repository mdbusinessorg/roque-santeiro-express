begin;

create table public.admin_assistant_seen (
  admin_id uuid primary key references public.profiles(id) on delete cascade,
  seen_at timestamptz not null
);
create table public.admin_assistant_log (
  id bigint generated always as identity primary key,
  admin_id uuid not null references public.profiles(id),
  action text not null,
  target_id uuid not null,
  created_at timestamptz not null default now()
);
alter table public.admin_assistant_seen enable row level security;
alter table public.admin_assistant_log enable row level security;
revoke all on public.admin_assistant_seen, public.admin_assistant_log from public, anon, authenticated;
grant select on public.admin_assistant_log to authenticated;
create policy admin_assistant_log_read on public.admin_assistant_log for select to authenticated using (public.is_roque_admin());

create function public.admin_assistant_feed(p_before timestamptz default null, p_kind text default null, p_id uuid default null, p_count_only boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare checked timestamptz := now();
declare seen timestamptz;
begin
  if not public.is_roque_admin() then raise exception 'Sem permissão' using errcode = '42501'; end if;
  select seen_at into seen from public.admin_assistant_seen where admin_id = auth.uid();
  return (
    with movements(kind, id, title, detail, status, phone, venue_phone, created_at) as (
      select 'order', o.id, o.code, o.contact_name, o.payment_status, o.contact_phone, null::text, o.created_at from public.orders o
      union all
      select 'proof', o.id, o.code, o.contact_name, o.payment_status, o.contact_phone, null, max(a.created_at)
      from public.audit_logs a join public.orders o on o.id::text = a.entity_id
      where a.action = 'payment.proof_submitted' group by o.id
      union all
      select 'booking', b.id, b.customer_name, s.name || ' · ' || to_char(sl.starts_at at time zone 'Africa/Luanda', 'DD/MM/YYYY HH24:MI'),
        b.status, b.customer_phone, v.whatsapp, b.created_at
      from public.service_bookings b join public.service_slots sl on sl.id = b.slot_id
      join public.services s on s.id = sl.service_id join public.stores v on v.id = s.store_id
      union all
      select 'store', v.id, v.name, '', v.status, coalesce(v.whatsapp, v.phone), null, v.created_at from public.stores v where not v.is_demo and not v.is_official
      union all
      select 'review', r.id, p.name, r.rating::text || '/5', r.status, null, null, r.created_at from public.reviews r join public.products p on p.id = r.product_id
      union all
      select 'partner', p.id, p.display_name, '', p.status, p.phone, null, p.created_at from public.partners p
    ), counts as (
      select kind, count(*) n from movements where created_at > coalesce(seen, '-infinity') group by kind
    ), page as (
      select kind,id,title,detail,status,(phone is not null) has_phone,(venue_phone is not null) has_venue_phone,created_at,
        created_at > coalesce(seen, '-infinity') unread
      from movements where p_before is null or (created_at,kind,id) < (p_before,p_kind,p_id)
      order by created_at desc,kind desc,id desc limit 51
    )
    select jsonb_build_object('checked', checked, 'counts', coalesce((select jsonb_object_agg(kind,n) from counts), '{}'),
      'items', case when p_count_only then '[]'::jsonb else coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,kind desc,id desc) from page), '[]') end)
  );
end $$;

create function public.admin_assistant_mark_seen(p_checked timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_roque_admin() then raise exception 'Sem permissão' using errcode = '42501'; end if;
  insert into public.admin_assistant_seen(admin_id, seen_at) values (auth.uid(), least(p_checked, now()))
  on conflict (admin_id) do update set seen_at = greatest(admin_assistant_seen.seen_at, excluded.seen_at);
end $$;

create function public.admin_assistant_approve(p_action text, p_id uuid, p_note text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare recipient text;
declare message text;
begin
  if not public.is_roque_admin() then raise exception 'Sem permissão' using errcode = '42501'; end if;
  case p_action
    when 'payment' then
      perform 1 from public.orders where id = p_id and status <> 'cancelled' and payment_status in ('pending','awaiting_confirmation') for update;
      if not found then raise exception 'O pagamento já não aguarda confirmação.'; end if;
      perform public.admin_set_payment(p_id, 'paid');
    when 'booking_confirm', 'booking_cancel' then
      update public.service_bookings set status = case when p_action = 'booking_confirm' then 'confirmed' else 'cancelled' end
      where id = p_id and (status = 'pending' or (p_action = 'booking_cancel' and status = 'confirmed'));
      if not found then raise exception 'A marcação já não permite esta alteração.'; end if;
    when 'store_approve', 'store_reject' then
      if p_action = 'store_reject' and nullif(btrim(p_note), '') is null then raise exception 'Indique o motivo da rejeição.'; end if;
      perform 1 from public.stores where id = p_id and status in ('pending','info_requested') for update;
      if not found then raise exception 'A candidatura já não aguarda decisão.'; end if;
      perform public.admin_set_store_status(p_id, case when p_action = 'store_approve' then 'approved' else 'rejected' end, left(p_note, 500), null);
    when 'message_order' then
      select contact_phone, 'Olá! A equipa da Roque entra em contacto sobre a encomenda ' || code || '.' into recipient,message from public.orders where id = p_id;
    when 'message_booking', 'message_venue' then
      select case when p_action = 'message_venue' then v.whatsapp else b.customer_phone end,
        'Olá! A equipa da Roque entra em contacto sobre a marcação de ' || s.name ||
        ' para ' || to_char(sl.starts_at at time zone 'Africa/Luanda','DD/MM/YYYY HH24:MI') ||
        ' (Luanda). Referência: ' || b.id::text || '.' into recipient,message
      from public.service_bookings b join public.service_slots sl on sl.id = b.slot_id
      join public.services s on s.id = sl.service_id join public.stores v on v.id = s.store_id where b.id = p_id;
    when 'message_store' then
      select coalesce(whatsapp, phone), 'Olá! A equipa da Roque entra em contacto sobre a candidatura da loja ' || name || '.' into recipient,message from public.stores where id = p_id;
    when 'message_partner' then
      select phone, 'Olá! A equipa da Roque entra em contacto sobre a sua candidatura ao Roque Partners.' into recipient,message from public.partners where id = p_id;
    else raise exception 'Acção inválida.';
  end case;
  if p_action like 'message_%' then
    recipient := regexp_replace(coalesce(recipient,''), '[^0-9]', '', 'g');
    if recipient ~ '^00' then recipient := substr(recipient, 3); end if;
    if length(recipient) = 9 then recipient := '244' || recipient; end if;
    if recipient !~ '^[1-9][0-9]{8,14}$' or message is null then raise exception 'Não existe contacto WhatsApp válido.'; end if;
  end if;
  insert into public.admin_assistant_log(admin_id, action, target_id) values (auth.uid(), p_action, p_id);
  return case when message is not null then jsonb_build_object('phone',recipient,'text',message)::text end;
end $$;

revoke all on function public.admin_assistant_feed(timestamptz,text,uuid,boolean), public.admin_assistant_mark_seen(timestamptz), public.admin_assistant_approve(text,uuid,text) from public, anon;
grant execute on function public.admin_assistant_feed(timestamptz,text,uuid,boolean), public.admin_assistant_mark_seen(timestamptz), public.admin_assistant_approve(text,uuid,text) to authenticated;

commit;
