begin;

-- Envio por distância: taxa por província, com suplemento de envio rápido.
update public.settings set value = jsonb_build_object(
  'rse', 0, 'seller', 3500, 'pickup', 0,
  'zones', jsonb_build_object(
    'Luanda', 0, 'Icolo e Bengo', 3500, 'Bengo', 3500,
    'Cuanza Norte', 5000, 'Cuanza Sul', 5000, 'Uíge', 5000, 'Zaire', 5000, 'Malanje', 5000,
    'Benguela', 5000, 'Huambo', 5000, 'Bié', 5000,
    'Cabinda', 7500, 'Cuando', 7500, 'Cubango', 7500, 'Cunene', 7500, 'Huíla', 7500,
    'Lunda Norte', 7500, 'Lunda Sul', 7500, 'Moxico', 7500, 'Moxico Leste', 7500, 'Namibe', 7500))
where key = 'shipping';

update public.stores set delivery_methods = case when slug = 'roque-santeiro-express'
  then array['rse','seller','pickup'] else array['rse','seller'] end
where status = 'approved';

do $migration$
declare
  checkout text := pg_get_functiondef('public.place_order(jsonb,text,text,jsonb,text,jsonb,text)'::regprocedure);
  old_fee constant text := 'v_fee := coalesce((v_fees->>v_method)::numeric, 0);';
begin
  if strpos(checkout, old_fee) = 0 then raise exception 'Unexpected checkout definition'; end if;
  checkout := replace(checkout, old_fee, $body$v_fee := case when v_method = 'pickup' then 0 else
      coalesce((v_fees->'zones'->>(p_address->>'province'))::numeric, (v_fees->>'rse')::numeric, 0)
      + case when v_method = 'seller' then coalesce((v_fees->>'seller')::numeric, 0) else 0 end end;$body$);
  execute checkout;
end;
$migration$;

-- Convites: o acesso é atribuído quando a conta convidada confirmar o e-mail.
create table public.roque_team_invites (
  email text primary key check (email = lower(email)),
  invited_at timestamptz not null default now()
);
alter table public.roque_team_invites enable row level security;
revoke all on public.roque_team_invites from public, anon, authenticated;

create function public.roque_team_claim_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null
     and exists (select 1 from public.roque_team_invites i where i.email = lower(new.email)) then
    insert into public.roque_team(profile_id, previous_role)
      select p.id, p.role from public.profiles p
      where p.id = new.id and p.role in ('customer', 'seller', 'ops', 'admin')
      on conflict (profile_id) do nothing;
    if found then
      update public.profiles set role = 'admin' where id = new.id;
      delete from public.roque_team_invites where email = lower(new.email);
      insert into public.audit_logs(actor_id, action, entity, entity_id)
        values (new.id, 'roque_team.invite_claimed', 'profile', new.id::text);
    end if;
  end if;
  return new;
exception when others then
  return new;
end;
$$;
revoke all on function public.roque_team_claim_invite() from public, anon, authenticated;

create trigger zz_roque_team_claim_invite after insert or update of email_confirmed_at on auth.users
  for each row execute function public.roque_team_claim_invite();

create or replace function public.roque_team_list() returns table(email text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'super_admin') then
    raise exception 'Apenas o administrador geral pode gerir a equipa.' using errcode = '42501';
  end if;
  return query
    select u.email::text from public.roque_team t join auth.users u on u.id = t.profile_id
    union all select i.email || ' (convite pendente)' from public.roque_team_invites i
    order by 1;
end;
$$;

create or replace function public.roque_team_set(p_email text, p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  existing_role text;
  old_role text;
  address text := lower(btrim(replace(p_email, ' (convite pendente)', '')));
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'super_admin') then
    raise exception 'Apenas o administrador geral pode gerir a equipa.' using errcode = '42501';
  end if;
  select p.id, p.role into target, existing_role from auth.users u
    join public.profiles p on p.id = u.id
    where lower(u.email) = address and u.email_confirmed_at is not null
    for update of p;
  if target is null then
    if p_enabled then
      if address !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido.'; end if;
      insert into public.roque_team_invites(email) values (address) on conflict do nothing;
    else
      delete from public.roque_team_invites where email = address;
    end if;
    return;
  end if;
  if existing_role = 'super_admin' then raise exception 'O acesso do administrador geral não pode ser alterado aqui.'; end if;

  if p_enabled then
    insert into public.roque_team(profile_id, previous_role) values (target, existing_role)
      on conflict (profile_id) do nothing;
    if not found then return; end if;
    update public.profiles set role = 'admin' where id = target;
  else
    delete from public.roque_team where profile_id = target returning previous_role into old_role;
    if not found then return; end if;
    update public.profiles set role = old_role where id = target and role = 'admin';
  end if;

  insert into public.audit_logs(actor_id, action, entity, entity_id)
    values (auth.uid(), case when p_enabled then 'roque_team.grant' else 'roque_team.revoke' end, 'profile', target::text);
end;
$$;

insert into public.roque_team_invites(email) values ('erivaldo@gmail.com') on conflict do nothing;

commit;
