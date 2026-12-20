begin;

create function public.valid_product_variants(p_variants jsonb, p_images text[]) returns boolean
language plpgsql immutable set search_path = '' as $$
declare v jsonb;
begin
  if jsonb_typeof(p_variants) is distinct from 'array' or jsonb_array_length(p_variants) > 80 then return false; end if;
  for v in select value from jsonb_array_elements(p_variants) loop
    if jsonb_typeof(v) <> 'object' or coalesce(v->>'id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or (nullif(btrim(v->>'size'),'') is null and nullif(btrim(v->>'color'),'') is null)
      or coalesce(length(v->>'size'),0) > 60 or coalesce(length(v->>'color'),0) > 60
      or (v->>'swatch' is not null and v->>'swatch' !~ '^#[0-9A-Fa-f]{6}$')
      or (v->>'price' is not null and (jsonb_typeof(v->'price') <> 'number' or (v->>'price')::numeric not between 0.01 and 999999999999.99 or scale((v->>'price')::numeric) > 2))
      or (v->>'stock' is not null and (jsonb_typeof(v->'stock') <> 'number' or v->>'stock' !~ '^[0-9]{1,9}$'))
      or (v->>'image' is not null and not coalesce((v->>'image') = any(p_images), false))
    then return false; end if;
  end loop;
  return not exists (
    select 1 from jsonb_array_elements(p_variants) i group by i->>'id' having count(*) > 1
  ) and not exists (
    select 1 from jsonb_array_elements(p_variants) i group by lower(btrim(i->>'size')),lower(btrim(i->>'color')) having count(*) > 1
  );
end $$;

alter table public.products add column variants jsonb not null default '[]',
  add constraint product_variants_valid check (public.valid_product_variants(variants, images));
alter table public.order_items add column variant_id uuid, add column variant_size text, add column variant_color text,
  add column variant_stock_reserved boolean not null default false;

create function public.selected_product_variant(p_variants jsonb, p_id uuid) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v jsonb;
begin
  if p_id is null and jsonb_array_length(p_variants) = 0 then return null; end if;
  select item into v from jsonb_array_elements(p_variants) item where item->>'id' = p_id::text;
  if v is null then raise exception 'Seleccione uma opção válida do produto.' using errcode = '22023'; end if;
  return v;
end $$;

create function public.adjust_variant_stock(p_variants jsonb, p_id uuid, p_delta integer) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(case when i->>'id' = p_id::text and i->>'stock' is not null
    then jsonb_set(i, '{stock}', to_jsonb((i->>'stock')::int + p_delta)) else i end order by n), '[]')
  from jsonb_array_elements(p_variants) with ordinality as v(i,n);
$$;

do $migration$
declare
  checkout text := replace(pg_get_functiondef('public.place_order(jsonb,text,text,jsonb,text,jsonb,text)'::regprocedure), chr(13), '');
  cancel text := replace(pg_get_functiondef('public.set_sub_order_status(uuid,text,text)'::regprocedure), chr(13), '');
  stock_check constant text := 'if not v_supplier_fulfilled and v_prod.stock < v_qty then';
  reserved constant text := 'stock = stock - case when v_supplier_fulfilled then 0 else v_qty end';
  restore constant text := $sql$    update products p set stock = p\.stock \+ case when oi\.stock_reserved then oi\.quantity else 0 end, sold_count = greatest\(0, p\.sold_count - oi\.quantity\)[[:space:]]+from order_items oi where oi\.sub_order_id = p_sub and oi\.product_id = p\.id;$sql$;
begin
  if strpos(checkout, stock_check) = 0 or strpos(checkout, reserved) = 0
    or strpos(checkout, 'quantity, line_total, stock_reserved)') = 0
    or strpos(checkout, 'v_prod.price * v_qty, not v_supplier_fulfilled);') = 0
    or cancel !~ restore then raise exception 'Unexpected variant checkout definition'; end if;
  checkout := replace(checkout, 'v_qty int;', 'v_variant jsonb; v_variant_id uuid; v_unit numeric; v_qty int;');
  checkout := replace(checkout, stock_check, $sql$v_variant_id := (v_item->>'variant_id')::uuid;
      v_variant := public.selected_product_variant(v_prod.variants, v_variant_id);
      v_unit := coalesce((v_variant->>'price')::numeric, v_prod.price);
      v_supplier_fulfilled := v_supplier_fulfilled and v_variant->>'stock' is null;
      if not v_supplier_fulfilled and coalesce((v_variant->>'stock')::int,v_prod.stock) < v_qty then$sql$);
  checkout := replace(checkout, 'v_prod.stock; end if;', 'coalesce((v_variant->>''stock'')::int,v_prod.stock); end if;');
  checkout := replace(checkout, reserved, $sql$stock = stock - case when v_supplier_fulfilled or v_variant->>'stock' is not null then 0 else v_qty end,
        variants = case when v_variant->>'stock' is not null then public.adjust_variant_stock(variants,v_variant_id,-v_qty) else variants end$sql$);
  checkout := replace(checkout, 'quantity, line_total, stock_reserved)', 'quantity, line_total, stock_reserved, variant_id, variant_size, variant_color, variant_stock_reserved)');
  checkout := replace(checkout, 'v_prod.images[1], v_prod.price,', 'coalesce(v_variant->>''image'',v_prod.images[1]), v_unit,');
  checkout := replace(checkout, 'not v_supplier_fulfilled);', $sql$not v_supplier_fulfilled and v_variant->>'stock' is null,
        v_variant_id, v_variant->>'size', v_variant->>'color', v_variant->>'stock' is not null);$sql$);
  checkout := replace(checkout, 'v_prod.price * v_qty', 'v_unit * v_qty');
  cancel := replace(cancel, 'v_old text;', 'v_old text; v_line record;');
  cancel := regexp_replace(cancel, restore, $sql$    for v_line in select product_id, variant_id, sum(quantity)::int as sold,
      coalesce(sum(quantity) filter (where stock_reserved),0)::int as base_stock,
      coalesce(sum(quantity) filter (where variant_stock_reserved),0)::int as variant_stock
      from order_items where sub_order_id = p_sub group by product_id, variant_id order by product_id, variant_id
    loop
      update products p set stock = p.stock + v_line.base_stock, sold_count = greatest(0, p.sold_count - v_line.sold),
        variants = case when v_line.variant_stock > 0 then public.adjust_variant_stock(p.variants,v_line.variant_id,v_line.variant_stock) else p.variants end
      where p.id = v_line.product_id;
    end loop;$sql$);
  execute checkout;
  execute cancel;
end;
$migration$;

create or replace function public.register_whatsapp_purchase(p_items jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_items jsonb := '[]'; v_payload jsonb; v_total numeric := 0; v_id uuid;
  i record; p record; v jsonb; unit numeric; shared_qty int;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 40 then
    raise exception 'Carrinho inválido' using errcode = '22023';
  end if;
  for i in select * from jsonb_to_recordset(p_items) as x(product_id uuid, variant_id uuid, quantity integer) loop
    if i.quantity is null or i.quantity not between 1 and 999 or exists (
      select 1 from jsonb_array_elements(v_items) j where (j->>'product_id')::uuid = i.product_id and (j->>'variant_id')::uuid is not distinct from i.variant_id
    ) then raise exception 'Carrinho inválido' using errcode = '22023'; end if;
    select p0.* into strict p from public.products p0 join public.stores s on s.id=p0.store_id
      where p0.id=i.product_id and p0.status='active' and s.status='approved' and not s.is_demo;
    v := public.selected_product_variant(p.variants,i.variant_id);
    if v->>'stock' is not null and (v->>'stock')::int < i.quantity then raise exception 'Stock insuficiente'; end if;
    if v->>'stock' is null and not (p.stock = 0 and coalesce(p.specs->>'Disponibilidade','') = 'Sob encomenda'
        and exists(select 1 from public.roque_product_sources r where r.product_id = p.id)) then
      select coalesce(sum((j->>'quantity')::int),0) into shared_qty
        from jsonb_array_elements(v_items) j where (j->>'product_id')::uuid=p.id and (j->>'shared_stock')::boolean;
      if p.stock < shared_qty + i.quantity then raise exception 'Stock insuficiente'; end if;
    end if;
    unit := coalesce((v->>'price')::numeric,p.price);
    v_items := v_items || jsonb_build_array(jsonb_build_object('product_id',p.id,'variant_id',i.variant_id,
      'size',v->>'size','color',v->>'color','name',concat_ws(' · ',p.name,v->>'color',v->>'size'),
      'quantity',i.quantity,'price',unit,'shared_stock',v->>'stock' is null));
    v_total := v_total + unit * i.quantity;
  end loop;
  select jsonb_agg(case when j->>'variant_id' is null
    then j - array['product_id','variant_id','size','color','shared_stock']
    else j - 'shared_stock' end order by j->>'name', j->>'variant_id')
  into v_payload from jsonb_array_elements(v_items) j;
  insert into public.whatsapp_purchase_intents(items,subtotal) values (v_payload,v_total) returning id into v_id;
  return v_id;
end $$;

commit;
