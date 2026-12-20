begin;

alter table public.orders add column shipping_consolidated boolean not null default false;

do $migration$
declare
  checkout text := replace(pg_get_functiondef('public.place_order(jsonb,text,text,jsonb,text,jsonb,text)'::regprocedure), chr(13), '');
  original constant text := $body$    v_method := coalesce(p_delivery->>(v_store.store_id::text), 'rse');
    if v_method not in ('seller','rse','pickup') then v_method := 'rse'; end if;
    v_fee := case when v_method = 'pickup' then 0 else
      coalesce((v_fees->'zones'->>(p_address->>'province'))::numeric, (v_fees->>'rse')::numeric, 0)
      + case when v_method = 'seller' then coalesce((v_fees->>'seller')::numeric, 0) else 0 end end;$body$;
begin
  if strpos(checkout, original) = 0
     or strpos(checkout, 'where p.id in (select (e->>''product_id'')::uuid from jsonb_array_elements(p_items) e)') = 0
     or strpos(checkout, 'set subtotal = v_subtotal, shipping_total = v_ship') = 0 then
    raise exception 'Unexpected place_order definition';
  end if;
  checkout := replace(checkout, original, $body$    v_method := 'rse';
    v_fee := case when v_sub is null then
      greatest(0, coalesce((v_fees->'zones'->>(p_address->>'province'))::numeric, (v_fees->>'rse')::numeric, 0))
      else 0 end;$body$);
  checkout := replace(checkout,
    'where p.id in (select (e->>''product_id'')::uuid from jsonb_array_elements(p_items) e)',
    'where p.id in (select (e->>''product_id'')::uuid from jsonb_array_elements(p_items) e) order by p.store_id');
  checkout := replace(checkout, 'set subtotal = v_subtotal, shipping_total = v_ship',
    'set subtotal = v_subtotal, shipping_total = v_ship, shipping_consolidated = true');
  execute checkout;
end;
$migration$;

commit;
