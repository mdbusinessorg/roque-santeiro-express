begin;

alter table public.order_items add column if not exists stock_reserved boolean not null default true;

do $migration$
declare
  checkout text := pg_get_functiondef('public.place_order(jsonb,text,text,jsonb,text,jsonb,text)'::regprocedure);
  cancellation text := pg_get_functiondef('public.set_sub_order_status(uuid,text,text)'::regprocedure);
  stock_check constant text := 'if v_prod.stock < v_qty then';
  stock_update constant text := 'update products set stock = stock - v_qty, sold_count = sold_count + v_qty where id = v_prod.id;';
begin
  if strpos(checkout, 'v_qty int; v_rate') = 0
     or strpos(checkout, stock_check) = 0
     or strpos(checkout, stock_update) = 0
     or strpos(checkout, 'quantity, line_total)') = 0
     or strpos(checkout, 'v_qty, v_prod.price * v_qty);') = 0
     or strpos(cancellation, 'stock = p.stock + oi.quantity') = 0 then
    raise exception 'Unexpected checkout or cancellation definition';
  end if;

  checkout := replace(checkout, 'v_qty int; v_rate', 'v_qty int; v_supplier_fulfilled boolean; v_rate');
  checkout := replace(checkout, stock_check, $body$
      v_supplier_fulfilled := v_prod.stock = 0
        and coalesce(v_prod.specs->>'Disponibilidade', '') = 'Sob encomenda'
        and exists (select 1 from public.roque_product_sources where product_id = v_prod.id);
      if not v_supplier_fulfilled and v_prod.stock < v_qty then$body$);
  checkout := replace(checkout, stock_update, $body$
      update products set stock = stock - case when v_supplier_fulfilled then 0 else v_qty end,
        sold_count = sold_count + v_qty where id = v_prod.id;$body$);
  checkout := replace(checkout, 'quantity, line_total)', 'quantity, line_total, stock_reserved)');
  checkout := replace(checkout, 'v_qty, v_prod.price * v_qty);', 'v_qty, v_prod.price * v_qty, not v_supplier_fulfilled);');
  cancellation := replace(cancellation, 'stock = p.stock + oi.quantity', 'stock = p.stock + case when oi.stock_reserved then oi.quantity else 0 end');
  execute checkout;
  execute cancellation;
end;
$migration$;

commit;
