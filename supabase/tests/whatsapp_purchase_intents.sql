begin;

insert into public.stores(id, slug, name, status)
values ('bb111111-1111-1111-1111-111111111111', 'test-whatsapp', 'Test WhatsApp', 'approved');
insert into public.products(id, store_id, slug, name, price, stock, status)
values ('bb222222-2222-2222-2222-222222222222', 'bb111111-1111-1111-1111-111111111111',
        'test-whatsapp-item', 'Test item', 125, 8, 'active');

set local role anon;
select set_config('test.wa_id', public.register_whatsapp_purchase(
  '[{"product_id":"bb222222-2222-2222-2222-222222222222","quantity":2,"price":1}]'
)::text, true);

do $$
begin
  begin
    perform 1 from public.whatsapp_purchase_intents;
    raise exception 'Public user could read intents';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.register_whatsapp_purchase(
      '[{"product_id":"bb222222-2222-2222-2222-222222222222","quantity":0}]');
    raise exception 'Invalid quantity accepted';
  exception when invalid_parameter_value then null;
  end;
end $$;

reset role;
do $$
begin
  if not exists (
    select 1 from public.whatsapp_purchase_intents
    where id = current_setting('test.wa_id')::uuid and status = 'pending'
      and subtotal = 250 and items = '[{"name":"Test item","quantity":2,"price":125}]'
  ) then
    raise exception 'Intent did not use database prices or is not pending';
  end if;
  if (select stock from public.products where id = 'bb222222-2222-2222-2222-222222222222') <> 8 then
    raise exception 'Intent changed stock';
  end if;
end $$;
rollback;
