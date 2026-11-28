begin;

drop policy if exists cineduo_actividad_leer on realtime.messages;

create policy cineduo_actividad_leer
on realtime.messages
for select to authenticated
using (
  extension = 'presence'
  and exists (
    select 1
    from public.rooms r
    where (select realtime.topic()) = 'actividad-sala:' || r.id::text
      and r.redirect_room_id is null
      and (
        r.owner_id = (select auth.uid())
        or r.guest_id = (select auth.uid())
      )
  )
);

drop policy if exists cineduo_actividad_publicar on realtime.messages;

create policy cineduo_actividad_publicar
on realtime.messages
for insert to authenticated
with check (
  extension = 'presence'
  and exists (
    select 1
    from public.rooms r
    where (select realtime.topic()) = 'actividad-sala:' || r.id::text
      and r.redirect_room_id is null
      and (
        r.owner_id = (select auth.uid())
        or r.guest_id = (select auth.uid())
      )
  )
);

commit;