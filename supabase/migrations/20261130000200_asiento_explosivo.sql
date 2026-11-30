begin;

do $$ begin
  if to_regclass('public.room_games') is null or to_regclass('cineduo_private.game_definitions') is null
    or not exists(select 1 from information_schema.columns where table_schema='public'
      and table_name='room_challenges' and column_name='roulette_game_keys') then
    raise exception 'Primero aplica las migraciones de Memorama y Adivina la palabra.';
  end if;
end; $$;

-- Un único asiento con bomba, sorteado en el servidor al preparar la partida.
create or replace function cineduo_private.asientos_iniciar(p_context jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare v_sender uuid:=(p_context->>'sender_id')::uuid; v_recipient uuid:=(p_context->>'recipient_id')::uuid;
begin
  return jsonb_build_object(
    'state',jsonb_build_object('version',1,
      'seats',(select jsonb_agg(null::text) from generate_series(1,12)),
      'picked_by',(select jsonb_agg(null::text) from generate_series(1,12)),
      'turn_user_id',case when random()<0.5 then v_sender else v_recipient end,
      'exploded_index',null,'loser_id',null,'finish_at',null,'last_move',null),
    'secret',jsonb_build_object('bomb_index',floor(random()*12)::integer));
end;
$$;

create or replace function cineduo_private.asientos_mover(
  p_state jsonb,p_secret jsonb,p_action text,p_payload jsonb,
  p_user uuid,p_context jsonb,p_now timestamptz
)
returns jsonb language plpgsql set search_path='' as $$
declare
  v_state jsonb:=p_state; v_index integer; v_safe boolean;
  v_sender uuid:=(p_context->>'sender_id')::uuid; v_recipient uuid:=(p_context->>'recipient_id')::uuid;
  v_loser uuid;
begin
  if p_action='tick' then
    if p_state->>'finish_at' is not null and (p_state->>'finish_at')::timestamptz<=p_now then
      v_loser:=(p_state->>'loser_id')::uuid;
      return jsonb_build_object('state',p_state||jsonb_build_object('finish_at',null),'secret',p_secret,
        'winner_id',case when v_loser=v_sender then v_recipient else v_sender end);
    end if;
    return jsonb_build_object('state',p_state,'secret',p_secret,'wake_at',p_state->'finish_at');
  end if;
  if p_action<>'choose' then raise exception 'Movimiento desconocido.' using errcode='22023'; end if;
  if p_state->>'finish_at' is not null then raise exception 'La bomba ya explotó.' using errcode='P0001'; end if;
  if (p_state->>'turn_user_id')::uuid<>p_user then raise exception 'Es el turno de tu pareja.' using errcode='P0001'; end if;
  if jsonb_typeof(p_payload->'index') is distinct from 'number' or (p_payload->>'index') !~ '^[0-9]{1,2}$' then
    raise exception 'Elige un asiento válido.' using errcode='22023';
  end if;
  v_index:=(p_payload->>'index')::integer;
  if v_index<0 or v_index>=12 then raise exception 'Ese asiento no existe.' using errcode='22023'; end if;
  if p_state->'seats'->v_index is distinct from 'null'::jsonb then
    raise exception 'Ese asiento ya fue elegido.' using errcode='P0001';
  end if;
  v_safe:=v_index<>(p_secret->>'bomb_index')::integer;
  v_state:=jsonb_set(v_state,array['seats',v_index::text],to_jsonb(case when v_safe then 'safe'::text else 'bomb'::text end));
  v_state:=jsonb_set(v_state,array['picked_by',v_index::text],to_jsonb(p_user::text));
  v_state:=v_state||jsonb_build_object('last_move',jsonb_build_object('user_id',p_user,'index',v_index,'safe',v_safe));
  if v_safe then
    v_state:=v_state||jsonb_build_object('turn_user_id',case when p_user=v_sender then v_recipient else v_sender end);
  else
    v_state:=v_state||jsonb_build_object('exploded_index',v_index,'loser_id',p_user,'finish_at',p_now+interval '1400 milliseconds');
  end if;
  return jsonb_build_object('state',v_state,'secret',p_secret,'wake_at',v_state->'finish_at');
end;
$$;

insert into cineduo_private.game_definitions(game_key,initialize_function,move_function,position,enabled)
values('asientos','cineduo_private.asientos_iniciar'::regproc,'cineduo_private.asientos_mover'::regproc,3,true)
on conflict(game_key) do update set initialize_function=excluded.initialize_function,
  move_function=excluded.move_function,position=excluded.position,enabled=true;
revoke all on function cineduo_private.asientos_iniciar(jsonb) from public,anon,authenticated;
revoke all on function cineduo_private.asientos_mover(jsonb,jsonb,text,jsonb,uuid,jsonb,timestamptz) from public,anon,authenticated;

-- Tres juegos reciben tres sectores cada uno. Los giros existentes conservan sus ocho sectores.
alter table public.room_challenges add column if not exists roulette_sector_count integer not null default 8;
alter table public.room_challenges drop constraint if exists room_challenges_roulette_slot_check;
alter table public.room_challenges drop constraint if exists room_challenges_roulette_sector_count_check;
alter table public.room_challenges add constraint room_challenges_roulette_sector_count_check
  check(roulette_sector_count between 2 and 64);
alter table public.room_challenges add constraint room_challenges_roulette_slot_check
  check(roulette_slot is null or (roulette_slot>=0 and roulette_slot<roulette_sector_count));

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
  v_games text[];
  v_sectores integer;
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
    if p_juego is null or not exists(select 1 from cineduo_private.game_definitions where game_key = p_juego and enabled) then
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
    select array_agg(game_key order by position) into v_games from cineduo_private.game_definitions where enabled;
    if coalesce(array_length(v_games, 1), 0) = 0 then raise exception 'No hay juegos disponibles.' using errcode = 'P0001'; end if;
    v_sectores := array_length(v_games, 1) * ceil(8.0 / array_length(v_games, 1))::integer;
    if v_sectores > 64 then raise exception 'Hay demasiados juegos para esta ruleta.' using errcode = 'P0001'; end if;
    v_slot := floor(random() * v_sectores)::integer;
    v_reto.roulette_sector_count := v_sectores;
    v_reto.roulette_slot := v_slot;
    v_reto.roulette_game_keys := v_games;
    v_reto.selected_game := v_games[(v_slot % array_length(v_games, 1)) + 1];
    v_reto.roulette_starts_at := v_ahora + interval '3 seconds';
    v_reto.roulette_ends_at := v_ahora + interval '8 seconds';
  end if;

  update public.room_challenges set
    sender_ready_at = v_reto.sender_ready_at,
    recipient_ready_at = v_reto.recipient_ready_at,
    selected_game = v_reto.selected_game,
    roulette_slot = v_reto.roulette_slot,
    roulette_sector_count = v_reto.roulette_sector_count,
    roulette_game_keys = v_reto.roulette_game_keys,
    roulette_starts_at = v_reto.roulette_starts_at,
    roulette_ends_at = v_reto.roulette_ends_at,
    updated_at = now()
  where id = p_reto_id;
end;
$$;






notify pgrst,'reload schema';
commit;
