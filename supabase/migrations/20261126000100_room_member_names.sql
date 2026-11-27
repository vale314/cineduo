begin;

create function public.nombres_de_mis_salas()
returns table (room_id uuid, owner_name text, guest_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select sala.id, anfitrion.display_name, invitado.display_name
  from public.rooms as sala
  join public.profiles as anfitrion on anfitrion.id = sala.owner_id
  left join public.profiles as invitado on invitado.id = sala.guest_id
  where (select auth.uid()) in (sala.owner_id, sala.guest_id);
$$;

revoke execute on function public.nombres_de_mis_salas()
  from public, anon, authenticated;

grant execute on function public.nombres_de_mis_salas()
  to authenticated;

commit;