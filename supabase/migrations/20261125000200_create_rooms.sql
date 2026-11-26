begin;

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  guest_id uuid references public.profiles(id) on delete set null,
  invite_code text not null unique default upper(left(replace(gen_random_uuid()::text, '-', ''), 12)),
  created_at timestamptz not null default now(),
  check (owner_id <> guest_id)
);
create index rooms_owner_idx on public.rooms(owner_id);
create index rooms_guest_idx on public.rooms(guest_id);
alter table public.rooms enable row level security;
revoke all on public.rooms from public, anon, authenticated;
grant select on public.rooms to authenticated;
create policy "Leer salas propias" on public.rooms for select to authenticated
using ((select auth.uid()) in (owner_id, guest_id));

create function public.create_room() returns uuid
language sql security definer set search_path = '' as $$
  insert into public.rooms(owner_id) values (auth.uid()) returning id;
$$;

create function public.join_room(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  room public.rooms%rowtype;
begin
  if caller is null then raise exception 'Se requiere sesión'; end if;
  select * into room from public.rooms where invite_code = upper(trim(code)) for update;
  if not found then return null; end if;
  if caller = room.owner_id or caller = room.guest_id then return room.id; end if;
  if room.guest_id is not null then return null; end if;
  update public.rooms set guest_id = caller where id = room.id;
  return room.id;
end;
$$;

revoke all on function public.create_room(), public.join_room(text) from public, anon;
grant execute on function public.create_room(), public.join_room(text) to authenticated;
commit;
