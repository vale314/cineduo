-- Ejecutar primero en Supabase > SQL Editor.
-- Los perfiles existentes reciben español. La política RLS actual se conserva.
begin;

alter table public.profiles
  add column if not exists preferred_language text not null default 'es';

-- También admite una columna creada previamente que todavía permita NULL.
update public.profiles
set preferred_language = 'es'
where preferred_language is null;

alter table public.profiles
  alter column preferred_language set default 'es',
  alter column preferred_language set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_preferred_language_check'
  ) then
    alter table public.profiles
      add constraint profiles_preferred_language_check
      check (preferred_language in ('es', 'en'));
  end if;
end;
$$;

commit;
