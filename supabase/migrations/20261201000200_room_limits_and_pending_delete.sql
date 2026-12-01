-- Límites para las salas activas creadas por cada usuario.
-- Las salas redirigidas y las salas a las que entra como invitado no cuentan.
begin;

create or replace function public.create_room()
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  usuario uuid := auth.uid();
  total_salas bigint;
  salas_pendientes bigint;
  nueva_sala uuid;
begin
  if usuario is null then
    raise exception using
      errcode = '28000',
      message = 'CINEDUO_AUTH_REQUIRED';
  end if;

  -- Serializa las creaciones del mismo usuario hasta terminar la transacción.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('cineduo:room-owner:' || usuario::text, 0)
  );

  select count(*), count(*) filter (where guest_id is null)
  into total_salas, salas_pendientes
  from public.rooms
  where owner_id = usuario
    and redirect_room_id is null;

  if total_salas >= 4 then
    raise exception using
      errcode = 'P0001',
      message = 'CINEDUO_ROOM_LIMIT_TOTAL';
  end if;

  if salas_pendientes >= 2 then
    raise exception using
      errcode = 'P0001',
      message = 'CINEDUO_ROOM_LIMIT_PENDING';
  end if;

  insert into public.rooms (owner_id)
  values (usuario)
  returning id into nueva_sala;

  return nueva_sala;
end;
$$;

create or replace function public.delete_pending_room(p_room_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  usuario uuid := auth.uid();
  sala public.rooms%rowtype;
begin
  if usuario is null then
    raise exception using
      errcode = '28000',
      message = 'CINEDUO_AUTH_REQUIRED';
  end if;

  -- join_room también bloquea esta fila: si alguien entró, no se borra.
  select * into sala
  from public.rooms
  where id = p_room_id
    and owner_id = usuario
  for update;

  if not found then return false; end if;
  if sala.guest_id is not null or sala.redirect_room_id is not null then
    return false;
  end if;

  delete from public.rooms
  where id = sala.id
    and owner_id = usuario
    and guest_id is null
    and redirect_room_id is null;

  return found;
end;
$$;

-- La tabla conserva sus permisos de solo lectura para authenticated.
-- Las escrituras continúan pasando exclusivamente por las funciones permitidas.
revoke all on function public.create_room() from public, anon;
revoke all on function public.delete_pending_room(uuid) from public, anon;
grant execute on function public.create_room() to authenticated;
grant execute on function public.delete_pending_room(uuid) to authenticated;

commit;
