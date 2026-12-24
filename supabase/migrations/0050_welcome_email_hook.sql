create extension if not exists pg_net;

create or replace function public.notify_welcome_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  hook_secret text;
  user_email text;
  user_name text;
begin
  select value into hook_secret from public.settings where key = 'welcome_hook_secret';
  if hook_secret is null or hook_secret = '' then
    return new;
  end if;

  user_email := new.email;
  user_name := coalesce(new.full_name, '');

  if user_email is not null and user_email <> '' then
    perform net.http_post(
      url := 'https://roquesanteiroexpress.com/api/boas-vindas',
      headers := jsonb_build_object(
        'content-type', 'application/json',
        'x-hook-secret', hook_secret
      ),
      body := jsonb_build_object('email', user_email, 'name', user_name)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists on_profile_created_welcome on public.profiles;
create trigger on_profile_created_welcome
  after insert on public.profiles
  for each row execute function public.notify_welcome_email();
