begin;

create table if not exists public.room_challenges (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  sender_name text not null,
  recipient_name text not null,
  media_type text not null check (media_type in ('movie', 'tv')),
  tmdb_id integer not null check (tmdb_id > 0),
  title text not null check (length(btrim(title)) between 1 and 500),
  poster_path text,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

create unique index if not exists room_challenges_one_active
  on public.room_challenges(room_id) where status in ('pending', 'accepted');

alter table public.room_challenges enable row level security;
revoke all on public.room_challenges from anon, authenticated;
grant select on public.room_challenges to authenticated;

drop policy if exists room_challenges_members_read on public.room_challenges;
create policy room_challenges_members_read
on public.room_challenges for select to authenticated
using (
  (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()))
  and exists (
    select 1 from public.rooms r
    where r.id = room_id and r.redirect_room_id is null
      and (
        (r.owner_id = sender_id and r.guest_id = recipient_id)
        or (r.owner_id = recipient_id and r.guest_id = sender_id)
      )
  )
);

create or replace function public.cineduo_crear_reto(
  p_room_id uuid,
  p_media_type text,
  p_tmdb_id integer,
  p_title text,
  p_poster_path text default null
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
  where id = p_room_id and redirect_room_id is null
    and guest_id is not null and (owner_id = v_usuario or guest_id = v_usuario)
  for update;
  if not found then
    raise exception 'No tienes acceso a esta sala.' using errcode = '42501';
  end if;

  if p_media_type is null or p_media_type not in ('movie', 'tv')
    or p_tmdb_id is null or p_tmdb_id <= 0 then
    raise exception 'Título inválido.' using errcode = '22023';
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
      and v_existente.tmdb_id = p_tmdb_id then return v_existente.id; end if;
    raise exception 'Ya tienen un reto activo. Ábrelo desde el círculo.' using errcode = 'P0001';
  end if;

  v_pareja := case when v_sala.owner_id = v_usuario then v_sala.guest_id else v_sala.owner_id end;
  select left(coalesce(nullif(btrim(display_name), ''), 'Tu pareja'), 80)
    into v_nombre from public.profiles where id = v_usuario;
  select left(coalesce(nullif(btrim(display_name), ''), 'Tu pareja'), 80)
    into v_nombre_pareja from public.profiles where id = v_pareja;

  insert into public.room_challenges (
    room_id, sender_id, recipient_id, sender_name, recipient_name,
    media_type, tmdb_id, title, poster_path
  ) values (
    p_room_id, v_usuario, v_pareja, coalesce(v_nombre, 'Tu pareja'),
    coalesce(v_nombre_pareja, 'Tu pareja'), p_media_type, p_tmdb_id, btrim(p_title), p_poster_path
  ) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.cineduo_responder_reto(p_reto_id uuid, p_accion text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_room_id uuid;
  v_reto public.room_challenges%rowtype;
begin
  select room_id into v_room_id from public.room_challenges where id = p_reto_id;
  perform 1 from public.rooms r
    where r.id = v_room_id and r.redirect_room_id is null
      and (r.owner_id = v_usuario or r.guest_id = v_usuario)
    for update;
  if not found then
    raise exception 'No tienes acceso a este reto.' using errcode = '42501';
  end if;

  select c.* into v_reto from public.room_challenges c
    join public.rooms r on r.id = c.room_id
    where c.id = p_reto_id and (c.sender_id = v_usuario or c.recipient_id = v_usuario)
      and (
        (r.owner_id = c.sender_id and r.guest_id = c.recipient_id)
        or (r.owner_id = c.recipient_id and r.guest_id = c.sender_id)
      )
    for update of c;
  if not found then
    raise exception 'No tienes acceso a este reto.' using errcode = '42501';
  end if;

  case p_accion
    when 'accept' then
      if v_usuario <> v_reto.recipient_id then
        raise exception 'Solo tu pareja puede aceptar el reto.' using errcode = '42501';
      end if;
      if v_reto.status = 'accepted' then return; end if;
      if v_reto.status <> 'pending' then
        raise exception 'Este reto ya terminó.' using errcode = 'P0001';
      end if;
      update public.room_challenges set status = 'accepted', updated_at = now() where id = p_reto_id;
    when 'reject' then
      if v_usuario <> v_reto.recipient_id then
        raise exception 'Solo tu pareja puede rechazar el reto.' using errcode = '42501';
      end if;
      if v_reto.status = 'rejected' then return; end if;
      if v_reto.status <> 'pending' then
        raise exception 'Este reto ya terminó.' using errcode = 'P0001';
      end if;
      update public.room_challenges set status = 'rejected', updated_at = now() where id = p_reto_id;
    when 'cancel' then
      if v_reto.status = 'cancelled' then return; end if;
      if v_reto.status not in ('pending', 'accepted') then
        raise exception 'Este reto ya terminó.' using errcode = 'P0001';
      end if;
      if v_reto.status = 'pending' and v_usuario <> v_reto.sender_id then
        raise exception 'Puedes rechazar este reto.' using errcode = '42501';
      end if;
      update public.room_challenges set status = 'cancelled', updated_at = now() where id = p_reto_id;
    else
      raise exception 'Acción inválida.' using errcode = '22023';
  end case;
end;
$$;

revoke all on function public.cineduo_crear_reto(uuid, text, integer, text, text) from public, anon;
revoke all on function public.cineduo_responder_reto(uuid, text) from public, anon;
grant execute on function public.cineduo_crear_reto(uuid, text, integer, text, text) to authenticated;
grant execute on function public.cineduo_responder_reto(uuid, text) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_challenges'
    ) then
    alter publication supabase_realtime add table public.room_challenges;
  end if;
end;
$$;

commit;
