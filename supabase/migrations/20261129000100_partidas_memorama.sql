begin;

-- Requiere las migraciones de retos y modos ya instaladas.
-- El sobre de la partida es común; los secretos y reglas pertenecen a cada juego.
create schema if not exists cineduo_private;
revoke all on schema cineduo_private from public, anon, authenticated;

create table if not exists public.room_games (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null unique references public.room_challenges(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  game_key text not null,
  status text not null default 'preparing'
    check (status in ('preparing', 'countdown', 'playing', 'finished', 'cancelled')),
  revision integer not null default 1 check (revision > 0),
  state jsonb not null,
  sender_ready boolean not null default false,
  recipient_ready boolean not null default false,
  starts_at timestamptz,
  wake_at timestamptz,
  winner_id uuid references auth.users(id) on delete set null,
  cancelled_by uuid references auth.users(id) on delete set null,
  sender_ack_at timestamptz,
  recipient_ack_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists room_games_room_idx on public.room_games(room_id);
alter table public.room_games enable row level security;
revoke all on public.room_games from public, anon, authenticated;
grant select on public.room_games to authenticated;
drop policy if exists room_games_members_read on public.room_games;
create policy room_games_members_read on public.room_games for select to authenticated
using (exists (
  select 1 from public.room_challenges c join public.rooms r on r.id = c.room_id
  where c.id = challenge_id and c.room_id = room_games.room_id
    and r.redirect_room_id is null
    and (c.sender_id = (select auth.uid()) or c.recipient_id = (select auth.uid()))
    and ((r.owner_id = c.sender_id and r.guest_id = c.recipient_id)
      or (r.owner_id = c.recipient_id and r.guest_id = c.sender_id))
));

create table if not exists cineduo_private.game_secrets (
  game_id uuid primary key references public.room_games(id) on delete cascade,
  secret jsonb not null
);
create table if not exists cineduo_private.game_definitions (
  game_key text primary key,
  initialize_function regproc not null,
  move_function regproc not null,
  position integer not null unique,
  enabled boolean not null default true
);
revoke all on all tables in schema cineduo_private from public, anon, authenticated;

-- Contrato interno: { state, secret, winner_id?, countdown? }.
-- Ni el mazo completo ni las reglas privadas se publican por Realtime.
create or replace function cineduo_private.memorama_iniciar(p_context jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare v_deck jsonb;
  p_sender uuid := (p_context->>'sender_id')::uuid;
  p_recipient uuid := (p_context->>'recipient_id')::uuid;
begin
  select jsonb_agg(x.symbol order by random()) into v_deck
    from (select s as symbol from generate_series(0, 7) s cross join generate_series(1, 2) n) x;
  return jsonb_build_object(
    'state', jsonb_build_object('version', 1, 'round', 1,
      'symbols', (select jsonb_agg(null::integer) from generate_series(1, 16)),
      'found', '[]'::jsonb, 'open', '[]'::jsonb,
      'scores', jsonb_build_object(p_sender::text, 0, p_recipient::text, 0),
      'turn_user_id', case when random() < 0.5 then p_sender else p_recipient end,
      'resolve_at', null),
    'secret', jsonb_build_object('deck', v_deck));
end;
$$;

create or replace function cineduo_private.memorama_mover(
  p_state jsonb, p_secret jsonb, p_action text, p_payload jsonb,
  p_user uuid, p_context jsonb, p_now timestamptz
)
returns jsonb language plpgsql set search_path = '' as $$
declare
  p_sender uuid := (p_context->>'sender_id')::uuid;
  p_recipient uuid := (p_context->>'recipient_id')::uuid;
  v_state jsonb := p_state;
  v_secret jsonb := p_secret;
  v_open jsonb := p_state->'open';
  v_found jsonb := p_state->'found';
  v_symbols jsonb := p_state->'symbols';
  v_turn uuid := (p_state->>'turn_user_id')::uuid;
  v_a integer; v_b integer; v_index integer; v_score integer;
  v_sender_score integer; v_recipient_score integer; v_deck jsonb;
begin
  if p_action = 'tick' then
    if p_state->>'resolve_at' is null or (p_state->>'resolve_at')::timestamptz > p_now then
      return jsonb_build_object('state', v_state, 'secret', v_secret, 'wake_at', v_state->'resolve_at');
    end if;
    v_a := (v_open->>0)::integer; v_b := (v_open->>1)::integer;
    if p_secret->'deck'->v_a = p_secret->'deck'->v_b then
      v_found := v_found || jsonb_build_array(v_a, v_b);
      v_score := (v_state->'scores'->>v_turn::text)::integer + 1;
      v_state := jsonb_set(v_state, array['scores', v_turn::text], to_jsonb(v_score));
      v_state := jsonb_set(v_state, '{found}', v_found);
    else
      v_symbols := jsonb_set(jsonb_set(v_symbols, array[v_a::text], 'null'::jsonb), array[v_b::text], 'null'::jsonb);
      v_turn := case when v_turn = p_sender then p_recipient else p_sender end;
    end if;
    v_state := v_state || jsonb_build_object('symbols', v_symbols, 'open', '[]'::jsonb,
      'turn_user_id', v_turn, 'resolve_at', null);
    if jsonb_array_length(v_found) = jsonb_array_length(v_symbols) then
      v_sender_score := (v_state->'scores'->>p_sender::text)::integer;
      v_recipient_score := (v_state->'scores'->>p_recipient::text)::integer;
      if v_sender_score <> v_recipient_score then
        return jsonb_build_object('state', v_state, 'secret', v_secret,
          'winner_id', case when v_sender_score > v_recipient_score then p_sender else p_recipient end);
      end if;
      -- 4-4: tres parejas adicionales garantizan un ganador, conservando los puntos.
      select jsonb_agg(x.symbol order by random()) into v_deck
        from (select s as symbol from generate_series(0, 2) s cross join generate_series(1, 2) n) x;
      v_secret := jsonb_build_object('deck', v_deck);
      v_state := v_state || jsonb_build_object('round', (v_state->>'round')::integer + 1,
        'symbols', (select jsonb_agg(null::integer) from generate_series(1, 6)),
        'found', '[]'::jsonb,
        'turn_user_id', case when random() < 0.5 then p_sender else p_recipient end);
      return jsonb_build_object('state', v_state, 'secret', v_secret, 'countdown', true);
    end if;
    return jsonb_build_object('state', v_state, 'secret', v_secret, 'wake_at', v_state->'resolve_at');
  end if;

  if p_action <> 'flip' then
    raise exception 'Movimiento desconocido.' using errcode = '22023';
  end if;
  if v_turn <> p_user then
    raise exception 'Es el turno de tu pareja.' using errcode = 'P0001';
  end if;
  if jsonb_array_length(v_open) >= 2 then
    raise exception 'Espera a que se resuelvan estas cartas.' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_payload->'index') is distinct from 'number'
    or (p_payload->>'index') !~ '^[0-9]{1,2}$' then
    raise exception 'Carta inválida.' using errcode = '22023';
  end if;
  v_index := (p_payload->>'index')::integer;
  if v_index < 0 or v_index >= jsonb_array_length(v_symbols)
    or v_found @> jsonb_build_array(v_index) or v_open @> jsonb_build_array(v_index) then
    raise exception 'Esa carta no está disponible.' using errcode = 'P0001';
  end if;
  v_open := v_open || jsonb_build_array(v_index);
  v_symbols := jsonb_set(v_symbols, array[v_index::text], p_secret->'deck'->v_index);
  v_state := v_state || jsonb_build_object('open', v_open, 'symbols', v_symbols,
    'resolve_at', case when jsonb_array_length(v_open) = 2 then p_now + interval '1100 milliseconds' else null end);
  return jsonb_build_object('state', v_state, 'secret', v_secret, 'wake_at', v_state->'resolve_at');
end;
$$;

insert into cineduo_private.game_definitions(game_key, initialize_function, move_function, position)
values ('memorama', 'cineduo_private.memorama_iniciar'::regproc, 'cineduo_private.memorama_mover'::regproc, 1)
on conflict(game_key) do update set initialize_function = excluded.initialize_function,
  move_function = excluded.move_function;

alter table public.room_challenges drop constraint if exists room_challenges_selected_game_check;
alter table public.room_challenges add constraint room_challenges_selected_game_check
  check(selected_game is null or selected_game ~ '^[a-z][a-z0-9_]{0,49}$');

alter table public.room_challenges drop constraint if exists room_challenges_status_check;
alter table public.room_challenges add constraint room_challenges_status_check
  check (status in ('pending', 'accepted', 'rejected', 'cancelled', 'finished'));

-- Las cancelaciones desde cualquier pantalla también terminan la partida.
create or replace function cineduo_private.cancelar_partida_del_reto()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'cancelled' and old.status is distinct from new.status then
    update public.room_games set status = 'cancelled', cancelled_by = auth.uid(),
      revision = revision + 1, finished_at = clock_timestamp(), updated_at = clock_timestamp()
      where challenge_id = new.id and status in ('preparing', 'countdown', 'playing');
  end if;
  return new;
end;
$$;
drop trigger if exists cineduo_cancelar_partida on public.room_challenges;
create trigger cineduo_cancelar_partida after update of status on public.room_challenges
  for each row execute function cineduo_private.cancelar_partida_del_reto();

-- Una sola entrada para todos los juegos. Bloqueos y revisiones evitan movimientos dobles.
create or replace function public.cineduo_partida_accion(
  p_reto_id uuid, p_accion text default 'sync', p_revision integer default null,
  p_movimiento text default null, p_datos jsonb default '{}'::jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid(); v_room uuid; v_reto public.room_challenges%rowtype;
  v_game public.room_games%rowtype; v_before public.room_games%rowtype;
  v_definition cineduo_private.game_definitions%rowtype;
  v_secret jsonb; v_output jsonb; v_now timestamptz; v_stale boolean := false;
begin
  if p_accion is null or p_accion not in ('sync', 'ready', 'move', 'cancel', 'ack') then
    raise exception 'Acción inválida.' using errcode = '22023';
  end if;
  select room_id into v_room from public.room_challenges where id = p_reto_id;
  perform 1 from public.rooms r where r.id = v_room and r.redirect_room_id is null
    and (r.owner_id = v_user or r.guest_id = v_user) for update;
  if not found then raise exception 'No tienes acceso a esta partida.' using errcode = '42501'; end if;
  select c.* into v_reto from public.room_challenges c join public.rooms r on r.id = c.room_id
    where c.id = p_reto_id and (c.sender_id = v_user or c.recipient_id = v_user)
      and ((r.owner_id = c.sender_id and r.guest_id = c.recipient_id)
        or (r.owner_id = c.recipient_id and r.guest_id = c.sender_id)) for update of c;
  if not found then raise exception 'No tienes acceso a esta partida.' using errcode = '42501'; end if;
  v_now := clock_timestamp();
  select * into v_game from public.room_games where challenge_id = p_reto_id for update;
  if v_game.id is null then
    if v_reto.status <> 'accepted' or v_reto.selected_game is null
      or (v_reto.roulette_ends_at is not null and v_reto.roulette_ends_at > v_now) then
      return jsonb_build_object('partida', null, 'server_now', v_now);
    end if;
    select * into v_definition from cineduo_private.game_definitions
      where game_key = v_reto.selected_game and enabled;
    if not found then raise exception 'Este juego todavía no está disponible.' using errcode = 'P0001'; end if;
    execute format('select %s($1)', v_definition.initialize_function)
      into v_output using to_jsonb(v_reto);
    insert into public.room_games(challenge_id, room_id, game_key, state)
      values (v_reto.id, v_reto.room_id, v_reto.selected_game, v_output->'state') returning * into v_game;
    insert into cineduo_private.game_secrets(game_id, secret) values(v_game.id, v_output->'secret');
  end if;
  v_before := v_game;
  select * into v_definition from cineduo_private.game_definitions where game_key = v_game.game_key;
  select secret into v_secret from cineduo_private.game_secrets where game_id = v_game.id;

  if v_reto.status = 'cancelled' and v_game.status not in ('finished', 'cancelled') then
    v_game.status := 'cancelled'; v_game.finished_at := v_now;
  end if;
  if v_game.status = 'countdown' and v_game.starts_at <= v_now then v_game.status := 'playing'; end if;

  -- Resuelve cartas por tiempo del servidor, también tras una reconexión.
  if v_game.status = 'playing' and p_accion not in ('cancel', 'ack') then
    execute format('select %s($1,$2,$3,$4,$5,$6,$7)', v_definition.move_function)
      into v_output using v_game.state, v_secret, 'tick', '{}'::jsonb, v_user,
        to_jsonb(v_reto), v_now;
    v_game.state := v_output->'state'; v_secret := v_output->'secret';
    v_game.wake_at := (v_output->>'wake_at')::timestamptz;
    if v_output->>'winner_id' is not null then
      v_game.status := 'finished'; v_game.winner_id := (v_output->>'winner_id')::uuid;
      if v_game.winner_id not in (v_reto.sender_id, v_reto.recipient_id) then
        raise exception 'Resultado inválido.' using errcode = '22023';
      end if;
      v_game.finished_at := v_now;
      update public.room_challenges set status = 'finished', updated_at = v_now where id = v_reto.id;
    elsif coalesce((v_output->>'draw')::boolean, false) then
      v_game.status := 'finished'; v_game.finished_at := v_now;
      update public.room_challenges set status = 'finished', updated_at = v_now where id = v_reto.id;
    elsif coalesce((v_output->>'countdown')::boolean, false) then
      v_game.status := 'countdown'; v_game.starts_at := v_now + interval '3 seconds';
    end if;
  end if;

  case p_accion
    when 'ready' then
      if v_game.status = 'preparing' then
        if v_user = v_reto.sender_id then v_game.sender_ready := true; else v_game.recipient_ready := true; end if;
        if v_game.sender_ready and v_game.recipient_ready then
          v_game.status := 'countdown'; v_game.starts_at := v_now + interval '3 seconds';
        end if;
      end if;
    when 'move' then
      if p_revision is null then raise exception 'Falta la revisión del tablero.' using errcode = '22023'; end if;
      v_stale := p_revision <> v_game.revision or v_before.state is distinct from v_game.state
        or v_before.status is distinct from v_game.status;
      if not v_stale and v_game.status = 'playing' then
        if p_movimiento is null or octet_length(coalesce(p_datos::text, '')) > 2048 then
          raise exception 'Movimiento inválido.' using errcode = '22023';
        end if;
        execute format('select %s($1,$2,$3,$4,$5,$6,$7)', v_definition.move_function)
          into v_output using v_game.state, v_secret, p_movimiento, coalesce(p_datos, '{}'::jsonb),
            v_user, to_jsonb(v_reto), v_now;
        v_game.state := v_output->'state'; v_secret := v_output->'secret';
    v_game.wake_at := (v_output->>'wake_at')::timestamptz;
      end if;
    when 'cancel' then
      if v_game.status not in ('finished', 'cancelled') then
        v_game.status := 'cancelled'; v_game.cancelled_by := v_user; v_game.finished_at := v_now;
        -- El trigger debe ver la partida ya cancelada para no duplicar revisiones.
      end if;
    when 'ack' then
      if v_game.status not in ('finished', 'cancelled') then
        raise exception 'La partida todavía está en curso.' using errcode = 'P0001';
      end if;
      if v_user = v_reto.sender_id then v_game.sender_ack_at := coalesce(v_game.sender_ack_at, v_now);
      else v_game.recipient_ack_at := coalesce(v_game.recipient_ack_at, v_now); end if;
    else null;
  end case;
  -- Cada módulo devuelve el mismo contrato, incluso si gana en el propio movimiento.
  if v_game.status = 'playing' and v_output->>'winner_id' is not null then
    v_game.winner_id := (v_output->>'winner_id')::uuid;
    if v_game.winner_id not in (v_reto.sender_id, v_reto.recipient_id) then
      raise exception 'Resultado inválido.' using errcode = '22023';
    end if;
    v_game.status := 'finished'; v_game.finished_at := v_now;
    update public.room_challenges set status = 'finished', updated_at = v_now where id = v_reto.id;
  elsif v_game.status = 'playing' and coalesce((v_output->>'draw')::boolean, false) then
    v_game.status := 'finished'; v_game.finished_at := v_now;
    update public.room_challenges set status = 'finished', updated_at = v_now where id = v_reto.id;
  end if;
  if v_game.status = 'playing' and coalesce((v_output->>'countdown')::boolean, false) then
    v_game.status := 'countdown'; v_game.starts_at := v_now + interval '3 seconds';
  end if;
  if v_game is distinct from v_before then
    v_game.revision := v_before.revision + 1; v_game.updated_at := v_now;
    update public.room_games set status = v_game.status, revision = v_game.revision,
      state = v_game.state, sender_ready = v_game.sender_ready, recipient_ready = v_game.recipient_ready,
      starts_at = v_game.starts_at, wake_at = v_game.wake_at, winner_id = v_game.winner_id, cancelled_by = v_game.cancelled_by,
      sender_ack_at = v_game.sender_ack_at, recipient_ack_at = v_game.recipient_ack_at,
      finished_at = v_game.finished_at, updated_at = v_now where id = v_game.id;
    update cineduo_private.game_secrets set secret = v_secret where game_id = v_game.id;
    if v_game.status = 'cancelled' and v_reto.status = 'accepted' then
      update public.room_challenges set status = 'cancelled', updated_at = v_now where id = v_reto.id;
    end if;
  end if;
  return jsonb_build_object('partida', to_jsonb(v_game), 'server_now', clock_timestamp(), 'desactualizado', v_stale);
end;
$$;

-- Mantiene el resultado hasta que cada participante lo cierre por separado.
create or replace function public.cineduo_estado_reto(p_room_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_sala public.rooms%rowtype; v_reto public.room_challenges%rowtype;
begin
  select * into v_sala from public.rooms where id = p_room_id and redirect_room_id is null
    and (owner_id = auth.uid() or guest_id = auth.uid());
  if not found then raise exception 'No tienes acceso a esta sala.' using errcode = '42501'; end if;
  select c.* into v_reto from public.room_challenges c
    left join public.room_games g on g.challenge_id = c.id
    where c.room_id = p_room_id
      and ((c.sender_id = v_sala.owner_id and c.recipient_id = v_sala.guest_id)
        or (c.sender_id = v_sala.guest_id and c.recipient_id = v_sala.owner_id))
      and (c.status in ('pending', 'accepted') or (
        c.status in ('finished', 'cancelled') and g.id is not null
        and not exists(select 1 from public.room_challenges newer where newer.room_id = c.room_id
          and (newer.created_at, newer.id) > (c.created_at, c.id))
        and case when auth.uid() = c.sender_id then g.sender_ack_at is null else g.recipient_ack_at is null end))
    order by case when c.status in ('pending', 'accepted') then 0 else 1 end, c.created_at desc, c.id desc limit 1;
  return jsonb_build_object('reto', case when v_reto.id is null then 'null'::jsonb else to_jsonb(v_reto) end,
    'server_now', clock_timestamp());
end;
$$;

revoke all on all functions in schema cineduo_private from public, anon, authenticated;
revoke all on function public.cineduo_partida_accion(uuid,text,integer,text,jsonb) from public, anon;
grant execute on function public.cineduo_partida_accion(uuid,text,integer,text,jsonb) to authenticated;

do $$ begin
  if exists(select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists(select 1 from pg_publication_tables where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'room_games') then
    alter publication supabase_realtime add table public.room_games;
  end if;
end; $$;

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
    v_reto.selected_game := v_games[(v_slot % array_length(v_games, 1)) + 1];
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


notify pgrst, 'reload schema';
commit;
