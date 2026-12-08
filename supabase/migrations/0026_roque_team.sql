begin;

create table public.roque_team (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  previous_role text not null check (previous_role in ('customer', 'seller', 'ops', 'admin'))
);
alter table public.roque_team enable row level security;
revoke all on public.roque_team from public, anon, authenticated;

create or replace function public.is_roque_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid()
      and (p.role = 'super_admin' or (p.role = 'admin' and exists (
        select 1 from public.roque_team t where t.profile_id = p.id
      )))
  );
$$;

create or replace function public.guard_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.role is distinct from old.role
    and current_user not in ('postgres', 'service_role', 'supabase_admin')
    and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'super_admin')
  then
    new.role := old.role;
  end if;
  return new;
end;
$$;

create function public.roque_team_list() returns table(email text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'super_admin') then
    raise exception 'Apenas o administrador geral pode gerir a equipa.' using errcode = '42501';
  end if;
  return query select u.email::text from public.roque_team t join auth.users u on u.id = t.profile_id order by u.email;
end;
$$;

create function public.roque_team_set(p_email text, p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  existing_role text;
  old_role text;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'super_admin') then
    raise exception 'Apenas o administrador geral pode gerir a equipa.' using errcode = '42501';
  end if;
  select p.id, p.role into target, existing_role from auth.users u
    join public.profiles p on p.id = u.id
    where lower(u.email) = lower(btrim(p_email)) and u.email_confirmed_at is not null
    for update of p;
  if target is null then raise exception 'A conta não existe ou ainda não confirmou o e-mail.'; end if;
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

revoke all on function public.roque_team_list(), public.roque_team_set(text, boolean) from public, anon;
grant execute on function public.roque_team_list(), public.roque_team_set(text, boolean) to authenticated;

commit;
