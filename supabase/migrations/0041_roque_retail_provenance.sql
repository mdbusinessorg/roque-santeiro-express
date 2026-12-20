begin;

alter table public.roque_product_sources
  add column supplier_name text,
  add column supplier_status text not null default 'unverified' check (supplier_status in ('unverified', 'verified')),
  add column retailer_sku text,
  add column retailer_gtin text,
  add column source_checked_at timestamptz,
  add column retailer_availability text check (retailer_availability in ('in_stock', 'preorder')),
  add column source_image_urls text[];

create unique index roque_product_sources_supplier_sku_idx
  on public.roque_product_sources(lower(supplier_name), retailer_sku)
  where supplier_name is not null and retailer_sku is not null;

create unique index roque_product_sources_retailer_gtin_idx
  on public.roque_product_sources(retailer_gtin)
  where retailer_gtin is not null;

comment on column public.roque_product_sources.source_cost is
  'Reference price observed at the listed retailer, not a verified acquisition cost.';
comment on column public.roque_product_sources.retailer_availability is
  'Availability on the reference listing at source_checked_at, not Roque stock.';

commit;
