begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null
    check (char_length(trim(display_name)) between 1 and 50),
  country_code text not null
    check (country_code in ('MX', 'US'))
);

alter table public.profiles enable row level security;

grant select, insert, update on public.profiles to authenticated;

create policy "Leer mi perfil"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "Crear mi perfil"
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));

create policy "Editar mi perfil"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

commit;