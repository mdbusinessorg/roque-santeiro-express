alter table public.services add column if not exists category text not null default 'outro'
  check (category in ('barbearia','salao','maquilhagem','unhas','estetica','massagem','fotografia','reparacao','outro'));
