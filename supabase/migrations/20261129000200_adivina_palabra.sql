    select jsonb_agg(to_jsonb(substr(p_secret->>'answer',i,1)) order by i) into v_mask
      from generate_series(1,length(p_secret->>'answer')) i;
    v_state:=jsonb_set(v_state,array['scores',p_user::text],to_jsonb(v_score));
    v_state:=v_state||jsonb_build_object('mask',v_mask,'solution',p_secret->>'answer',
      'round_winner_id',p_user,'advance_at',p_now+interval '1600 milliseconds');
  else
    v_state:=v_state||jsonb_build_object('turn_user_id',case when p_user=v_sender then v_recipient else v_sender end);
  end if;
  return jsonb_build_object('state',v_state,'secret',v_secret,'wake_at',v_state->'advance_at');
end;
$$;

insert into cineduo_private.game_definitions(game_key,initialize_function,move_function,position,enabled)
values('palabra','cineduo_private.palabra_iniciar'::regproc,'cineduo_private.palabra_mover'::regproc,2,true)
on conflict(game_key) do update set initialize_function=excluded.initialize_function,
  move_function=excluded.move_function,position=excluded.position,enabled=true;

revoke all on function cineduo_private.normalizar_palabra(text) from public,anon,authenticated;
revoke all on function cineduo_private.palabra_crear_ronda(jsonb,jsonb,integer,uuid,jsonb) from public,anon,authenticated;
revoke all on function cineduo_private.palabra_iniciar(jsonb) from public,anon,authenticated;
revoke all on function cineduo_private.palabra_mover(jsonb,jsonb,text,jsonb,uuid,jsonb,timestamptz) from public,anon,authenticated;

-- Conserva el conjunto de juegos de cada giro aunque se habiliten más después.
alter table public.room_challenges add column if not exists roulette_game_keys text[];
update public.room_challenges set roulette_game_keys=case when selected_game='palabra' then array['memorama','palabra']::text[] else array['memorama']::text[] end
  where selection_mode='roulette' and roulette_slot is not null and roulette_game_keys is null;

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
    v_slot := floor(random() * 8)::integer;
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
    roulette_game_keys = v_reto.roulette_game_keys,
    roulette_starts_at = v_reto.roulette_starts_at,
    roulette_ends_at = v_reto.roulette_ends_at,
    updated_at = now()
  where id = p_reto_id;
end;
$$;




notify pgrst,'reload schema';
commit;
