begin;

create table public.checkout_requests (
  customer_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid not null,
  result jsonb not null,
  primary key (customer_id, request_id)
);
alter table public.checkout_requests enable row level security;
revoke all on public.checkout_requests from public, anon, authenticated;

create function public.place_order_once(
  p_request_id uuid, p_items jsonb, p_contact_name text, p_contact_phone text,
  p_address jsonb, p_payment_method text, p_delivery jsonb, p_notes text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  customer uuid := auth.uid();
  response jsonb;
begin
  if customer is null or p_request_id is null then raise exception 'Pedido inválido'; end if;
  perform pg_advisory_xact_lock(hashtextextended(customer::text || ':' || p_request_id::text, 0));
  select result into response from public.checkout_requests
    where customer_id = customer and request_id = p_request_id;
  if found then return response; end if;
  response := public.place_order(p_items, p_contact_name, p_contact_phone, p_address, p_payment_method, p_delivery, p_notes);
  insert into public.checkout_requests values (customer, p_request_id, response);
  return response;
end;
$$;
revoke all on function public.place_order_once(uuid,jsonb,text,text,jsonb,text,jsonb,text) from public, anon;
grant execute on function public.place_order_once(uuid,jsonb,text,text,jsonb,text,jsonb,text) to authenticated;

commit;
