begin;

do $$
declare
  admin_id uuid := gen_random_uuid();
  customer_id uuid := gen_random_uuid();
  order_id uuid;
  feed jsonb;
begin
  insert into auth.users(id,email) values (admin_id, admin_id::text || '@assistant-test.invalid'), (customer_id, customer_id::text || '@assistant-test.invalid');
  update public.profiles set role = 'super_admin' where id = admin_id;
  insert into public.orders (customer_id,payment_method,contact_name,contact_phone)
    values (customer_id,'manual','Cliente teste','900000000') returning id into order_id;

  perform set_config('request.jwt.claim.sub', customer_id::text, true);
  execute 'set local role authenticated';
  begin
    perform public.admin_assistant_feed();
    raise exception 'Customer was able to read the admin feed';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.admin_assistant_approve('payment',order_id);
    raise exception 'Customer was able to approve a payment';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  feed := public.admin_assistant_feed();
  if not exists (select 1 from jsonb_array_elements(feed->'items') item where item->>'id'=order_id::text and item->>'unread'='true') then
    raise exception 'New order missing from assistant feed';
  end if;
  perform public.admin_assistant_mark_seen((feed->>'checked')::timestamptz);
  if public.admin_assistant_feed()->'counts' <> '{}'::jsonb then raise exception 'Seen cursor did not clear unread counts'; end if;
  perform public.admin_assistant_approve('payment',order_id);
  if not exists (select 1 from public.admin_assistant_log where target_id = order_id and action = 'payment') then raise exception 'Approval not audited'; end if;
  execute 'reset role';
  if (select payment_status from public.orders where id=order_id) <> 'paid' then raise exception 'Manual payment confirmation failed'; end if;
end $$;

select 'Assistant authorization, activity, last-seen and audited manual approval passed.' as result;
rollback;
