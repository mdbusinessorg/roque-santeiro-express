begin;

-- Visitas ao site: origem (google, directo, redes), caminho e data
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  anon text not null,
  user_id uuid references auth.users(id) on delete set null,
  path text not null,
  referrer text,
  source text not null default 'directo',
  created_at timestamptz not null default now()
);
create index if not exists page_views_created_idx on public.page_views(created_at desc);
create index if not exists page_views_source_idx on public.page_views(source, created_at desc);
alter table public.page_views enable row level security;

-- Só o admin lê as visitas; a escrita faz-se pela função abaixo
drop policy if exists page_views_admin_read on public.page_views;
create policy page_views_admin_read on public.page_views for select to authenticated
  using (public.is_roque_admin());

create or replace function public.log_page_view(p_anon text, p_path text, p_referrer text, p_source text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_anon is null or length(p_anon) > 64 or p_path is null or length(p_path) > 300 or left(p_path, 1) <> '/' then return; end if;
  insert into public.page_views(anon, user_id, path, referrer, source)
  values (left(p_anon, 64), auth.uid(), left(p_path, 300), left(coalesce(p_referrer, ''), 500),
          case when p_source in ('google', 'pesquisa', 'facebook', 'instagram', 'whatsapp', 'tiktok', 'directo') then p_source else 'outro' end);
end $$;
grant execute on function public.log_page_view(text, text, text, text) to anon, authenticated;

-- Caixa da loja física: entradas e saídas registadas no assistente
create table if not exists public.cash_movements (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('sale', 'income', 'expense', 'purchase')),
  amount numeric not null check (amount > 0),
  note text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists cash_movements_created_idx on public.cash_movements(created_at desc);
alter table public.cash_movements enable row level security;

drop policy if exists cash_movements_admin_read on public.cash_movements;
create policy cash_movements_admin_read on public.cash_movements for select to authenticated
  using (public.is_roque_admin());

create or replace function public.record_cash_movement(p_kind text, p_amount numeric, p_note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_roque_admin() then raise exception 'Sem permissão'; end if;
  if p_kind not in ('sale', 'income', 'expense', 'purchase') then raise exception 'Tipo inválido'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 999999999 then raise exception 'Valor inválido'; end if;
  insert into public.cash_movements(kind, amount, note, created_by)
  values (p_kind, round(p_amount, 2), left(coalesce(p_note, ''), 300), auth.uid())
  returning id into v_id;
  return v_id;
end $$;
grant execute on function public.record_cash_movement(text, numeric, text) to authenticated;

-- Ponto zero dos painéis financeiros: só contam encomendas e movimentos depois desta data
insert into public.settings(key, value)
  select 'finance_zeroed_at', to_jsonb(now()::text)
  where not exists (select 1 from public.settings where key = 'finance_zeroed_at');

commit;
