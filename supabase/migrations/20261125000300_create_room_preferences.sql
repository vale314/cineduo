begin;

create table public.room_preferences (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  country_code text not null check (country_code in ('MX', 'US')),
  provider_ids integer[] not null check (
    cardinality(provider_ids) > 0
    and array_position(provider_ids, null) is null
    and 0 < all (provider_ids)
  ),
  primary key (room_id, user_id)
);

alter table public.room_preferences enable row level security;

revoke all on public.room_preferences from public, anon, authenticated;
grant select, insert, update on public.room_preferences to authenticated;

create policy "Leer preferencias de mi sala"
on public.room_preferences for select to authenticated
using (
  exists (
    select 1 from public.rooms
    where rooms.id = room_preferences.room_id
      and (select auth.uid()) in (rooms.owner_id, rooms.guest_id)
  )
);

create policy "Guardar mis preferencias"
on public.room_preferences for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.rooms
    where rooms.id = room_preferences.room_id
      and (select auth.uid()) in (rooms.owner_id, rooms.guest_id)
  )
);

create policy "Actualizar mis preferencias"
on public.room_preferences for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.rooms
    where rooms.id = room_preferences.room_id
      and (select auth.uid()) in (rooms.owner_id, rooms.guest_id)
  )
);

commit;