begin;

alter table public.room_challenges
  add column if not exists selection_mode text not null default 'partner'
    check (selection_mode in ('partner', 'roulette')),
  add column if not exists selected_game text check (selected_game in ('memorama', 'palabra')),
  add column if not exists sender_ready_at timestamptz,
  add column if not exists recipient_ready_at timestamptz,
  add column if not exists roulette_slot integer check (roulette_slot between 0 and 7),
  add column if not exists roulette_starts_at timestamptz,
  add column if not exists roulette_ends_at timestamptz;

create or replace function public.cineduo_crear_reto(
  p_room_id uuid, p_media_type text, p_tmdb_id integer,
  p_title text, p_poster_path text, p_mode text
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_sala public.rooms%rowtype;
  v_existente public.room_challenges%rowtype;
  v_pareja uuid;
  v_nombre text;
  v_nombre_pareja text;
  v_id uuid;
begin
  select * into v_sala from public.rooms
  where id = p_room_id and redirect_room_id is null and guest_id is not null
    and (owner_id = v_usuario or guest_id = v_usuario)
  for update;
  if not found then
    raise exception 'No tienes acceso a esta sala.' using errcode = '42501';
  end if;
  if p_media_type is null or p_media_type not in ('movie', 'tv')
    or p_tmdb_id is null or p_tmdb_id <= 0
    or p_mode is null or p_mode not in ('partner', 'roulette') then
    raise exception 'Revisa el título y el modo del reto.' using errcode = '22023';
  end if;

  select * into v_existente from public.room_challenges
    where room_id = p_room_id and status in ('pending', 'accepted');
  if found and not (
    (v_existente.sender_id = v_sala.owner_id and v_existente.recipient_id = v_sala.guest_id)
    or (v_existente.sender_id = v_sala.guest_id and v_existente.recipient_id = v_sala.owner_id)
  ) then
    update public.room_challenges set status = 'cancelled', updated_at = now() where id = v_existente.id;
    v_existente.id := null;
  end if;
  if v_existente.id is not null then
    if v_existente.sender_id = v_usuario and v_existente.media_type = p_media_type
      and v_existente.tmdb_id = p_tmdb_id and v_existente.selection_mode = p_mode then
      return v_existente.id;
    end if;
    raise exception 'Ya tienen un reto activo. Ábrelo desde el círculo.' using errcode = 'P0001';
  end if;

  v_pareja := case when v_sala.owner_id = v_usuario then v_sala.guest_id else v_sala.owner_id end;
  select left(coalesce(nullif(btrim(display_name), ''), 'Tu pareja'), 80)
    into v_nombre from public.profiles where id = v_usuario;
  select left(coalesce(nullif(btrim(display_name), ''), 'Tu pareja'), 80)
    into v_nombre_pareja from public.profiles where id = v_pareja;

  insert into public.room_challenges (
    room_id, sender_id, recipient_id, sender_name, recipient_name,
    media_type, tmdb_id, title, poster_path, selection_mode
  ) values (
    p_room_id, v_usuario, v_pareja, coalesce(v_nombre, 'Tu pareja'),
    coalesce(v_nombre_pareja, 'Tu pareja'), p_media_type, p_tmdb_id, btrim(p_title), p_poster_path, p_mode
  ) returning id into v_id;
  return v_id;
end;
$$;

-- Conserva las llamadas anteriores de cinco parámetros.
create or replace function public.cineduo_crear_reto(
  p_room_id uuid, p_media_type text, p_tmdb_id integer,
  p_title text, p_poster_path text default null
)
returns uuid language sql security invoker set search_path = ''
as $$
  select public.cineduo_crear_reto(p_room_id, p_media_type, p_tmdb_id, p_title, p_poster_path, 'partner');
$$;

create or replace function public.cineduo_seleccion_reto(
  p_reto_id uuid, p_accion text, p_juego text default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_room_id uuid;
  v_reto public.room_challenges%rowtype;
  v_ahora timestamptz;
  v_slot integer;
begin
  select room_id into v_room_id from public.room_challenges where id = p_reto_id;
  perform 1 from public.rooms r where r.id = v_room_id and r.redirect_room_id is null
    and (r.owner_id = v_usuario or r.guest_id = v_usuario) for update;
  if not found then
    raise exception 'No tienes acceso a este reto.' using errcode = '42501';
  end if;
  select c.* into v_reto from public.room_challenges c
    join public.rooms r on r.id = c.room_id
    where c.id = p_reto_id and (c.sender_id = v_usuario or c.recipient_id = v_usuario)
      and ((r.owner_id = c.sender_id and r.guest_id = c.recipient_id)
        or (r.owner_id = c.recipient_id and r.guest_id = c.sender_id))
    for update of c;
  if not found then
    raise exception 'No tienes acceso a este reto.' using errcode = '42501';
  end if;
  v_ahora := clock_timestamp();
  if p_accion is null or p_accion not in ('ready', 'away', 'choose') then
    raise exception 'Acción inválida.' using errcode = '22023';
  end if;
  if v_reto.status <> 'accepted' then
    if p_accion = 'away' then return; end if;
    raise exception 'El reto debe estar aceptado.' using errcode = 'P0001';
  end if;

  if p_accion = 'choose' then
    if v_usuario <> v_reto.recipient_id or v_reto.selection_mode <> 'partner' then
      raise exception 'Este juego lo elige quien recibió el reto.' using errcode = '42501';
    end if;
    if p_juego is null or p_juego not in ('memorama', 'palabra') then
      raise exception 'Elige un juego disponible.' using errcode = '22023';
    end if;
    if v_reto.selected_game is not null then
      if v_reto.selected_game = p_juego then return; end if;
      raise exception 'Ya eligieron el juego de este reto.' using errcode = 'P0001';
    end if;
    update public.room_challenges set selected_game = p_juego, updated_at = now() where id = p_reto_id;
    return;
  end if;

  if v_reto.selected_game is not null then return; end if;
  if v_usuario = v_reto.sender_id then
    v_reto.sender_ready_at := case when p_accion = 'ready' then v_ahora else null end;
  else
    v_reto.recipient_ready_at := case when p_accion = 'ready' then v_ahora else null end;
  end if;

  if v_reto.selection_mode = 'roulette' and p_accion = 'ready'
    and v_reto.sender_ready_at > v_ahora - interval '12 seconds'
    and v_reto.recipient_ready_at > v_ahora - interval '12 seconds' then
    v_slot := floor(random() * 8)::integer;
    v_reto.roulette_slot := v_slot;
    v_reto.selected_game := case when v_slot % 2 = 0 then 'memorama' else 'palabra' end;
    v_reto.roulette_starts_at := v_ahora + interval '3 seconds';
    v_reto.roulette_ends_at := v_ahora + interval '8 seconds';
  end if;

  update public.room_challenges set
    sender_ready_at = v_reto.sender_ready_at,
    recipient_ready_at = v_reto.recipient_ready_at,
    selected_game = v_reto.selected_game,
    roulette_slot = v_reto.roulette_slot,
    roulette_starts_at = v_reto.roulette_starts_at,
    roulette_ends_at = v_reto.roulette_ends_at,
    updated_at = now()
  where id = p_reto_id;
end;
$$;

create or replace function public.cineduo_estado_reto(p_room_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_sala public.rooms%rowtype;
  v_reto public.room_challenges%rowtype;
begin
  select * into v_sala from public.rooms where id = p_room_id and redirect_room_id is null
    and (owner_id = auth.uid() or guest_id = auth.uid());
  if not found then
    raise exception 'No tienes acceso a esta sala.' using errcode = '42501';
  end if;
  select * into v_reto from public.room_challenges c
    where c.room_id = p_room_id and c.status in ('pending', 'accepted')
    and ((c.sender_id = v_sala.owner_id and c.recipient_id = v_sala.guest_id)
      or (c.sender_id = v_sala.guest_id and c.recipient_id = v_sala.owner_id));
  return jsonb_build_object(
    'reto', case when v_reto.id is null then 'null'::jsonb else to_jsonb(v_reto) end,
    'server_now', clock_timestamp()
  );
end;
$$;

revoke all on function public.cineduo_crear_reto(uuid,text,integer,text,text,text) from public,anon;
revoke all on function public.cineduo_crear_reto(uuid,text,integer,text,text) from public,anon;
revoke all on function public.cineduo_seleccion_reto(uuid,text,text) from public,anon;
revoke all on function public.cineduo_estado_reto(uuid) from public,anon;
grant execute on function public.cineduo_crear_reto(uuid,text,integer,text,text,text) to authenticated;
grant execute on function public.cineduo_crear_reto(uuid,text,integer,text,text) to authenticated;
grant execute on function public.cineduo_seleccion_reto(uuid,text,text) to authenticated;
grant execute on function public.cineduo_estado_reto(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
