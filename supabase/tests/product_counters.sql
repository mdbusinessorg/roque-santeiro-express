begin;

do $$
declare
  product uuid;
  visitor uuid := gen_random_uuid();
  view_session uuid := gen_random_uuid();
  events jsonb;
  initial jsonb;
  result jsonb;
begin
  select p.id into strict product from public.products p join public.stores s on s.id = p.store_id
  where p.status = 'active' and s.status = 'approved' limit 1;
  initial := public.product_engagement(product);
  events := jsonb_build_array(jsonb_build_object('kind','view','product_id',product,'view_session',view_session));

  execute 'set local role anon';
  perform public.log_interactions('counter-test', events || jsonb_build_array(jsonb_build_object('kind','click','product_id',product)));
  perform public.log_interactions('counter-test', events);
  execute 'reset role';

  insert into auth.users(id,email) values (visitor, visitor::text || '@counter-test.invalid');
  perform set_config('request.jwt.claim.sub', visitor::text, true);
  execute 'set local role authenticated';
  perform public.log_interactions('counter-test', events || jsonb_build_array(jsonb_build_object('kind','click','product_id',product)));
  perform public.log_interactions('counter-test', jsonb_build_array(jsonb_build_object('kind','view','product_id',product,'view_session',gen_random_uuid())));
  insert into public.wishlists (user_id,product_id) values (visitor,product);
  result := public.product_engagement(product);
  if (result->>'views')::int <> (initial->>'views')::int + 2
    or (result->>'clicks')::int <> (initial->>'clicks')::int + 2
    or (result->>'wishlists')::int <> (initial->>'wishlists')::int + 1 then
    raise exception 'Unexpected counters: % -> %', initial, result;
  end if;
  delete from public.wishlists where user_id = visitor and product_id = product;
  if public.product_engagement(product)->>'wishlists' <> initial->>'wishlists' then raise exception 'Favourite removal did not decrement the count'; end if;
  execute 'reset role';
end $$;

select 'Anonymous and authenticated counters, session dedupe and wishlist add/remove passed.' as result;
rollback;
