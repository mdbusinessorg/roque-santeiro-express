begin;

insert into auth.users(id, email, email_confirmed_at) values
  ('26000000-0000-4000-8000-000000000001', 'roque-team-owner@example.invalid', now()),
  ('26000000-0000-4000-8000-000000000002', 'roque-team-partner@example.invalid', now()),
  ('26000000-0000-4000-8000-000000000003', 'roque-team-other@example.invalid', now());
update public.profiles set role = 'super_admin' where id = '26000000-0000-4000-8000-000000000001';
update public.profiles set role = 'admin' where id = '26000000-0000-4000-8000-000000000003';

set local role authenticated;
do $$
begin
  perform set_config('request.jwt.claim.sub', '26000000-0000-4000-8000-000000000003', true);
  if public.is_roque_admin() then raise exception 'An ordinary admin has the Roque dashboard.'; end if;
  begin
    perform public.roque_team_set('roque-team-partner@example.invalid', true);
    raise exception 'An ordinary admin assigned a partner.';
  exception when insufficient_privilege then null;
  end;
  update public.profiles set role = 'super_admin' where id = auth.uid();
  if public.is_roque_admin() then raise exception 'An ordinary admin promoted itself.'; end if;

  perform set_config('request.jwt.claim.sub', '26000000-0000-4000-8000-000000000001', true);
  if not public.is_roque_admin() then raise exception 'Owner dashboard access was lost.'; end if;
  perform public.roque_team_set(' ROQUE-TEAM-PARTNER@EXAMPLE.INVALID ', true);
  perform public.roque_team_set('roque-team-partner@example.invalid', true);
  if (select count(*) from public.roque_team_list() where email = 'roque-team-partner@example.invalid') <> 1 then
    raise exception 'The partner was not uniquely assigned.';
  end if;

  perform set_config('request.jwt.claim.sub', '26000000-0000-4000-8000-000000000002', true);
  if not public.is_roque_admin() then raise exception 'The partner cannot open the dashboard.'; end if;
  begin
    perform public.roque_team_list();
    raise exception 'The partner can list team assignments.';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', '26000000-0000-4000-8000-000000000001', true);
  perform public.roque_team_set('roque-team-partner@example.invalid', false);
  perform set_config('request.jwt.claim.sub', '26000000-0000-4000-8000-000000000002', true);
  if public.is_roque_admin() or not exists (select 1 from public.profiles where id = auth.uid() and role = 'customer') then
    raise exception 'Revocation did not restore the original role.';
  end if;
end;
$$;

select 'Roque team permission checks passed.' as result;
rollback;
