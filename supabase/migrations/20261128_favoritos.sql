begin;

create table if not exists public.room_titles (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  media_type text not null check (media_type in ('movie', 'tv')),
  tmdb_id integer not null check (tmdb_id > 0),
  title text not null check (length(btrim(title)) between 1 and 500),
  poster_path text,
  added_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  watched_at timestamptz,
  unique (room_id, media_type, tmdb_id)
);

create index if not exists room_titles_list_idx
  on public.room_titles(room_id, media_type, created_at desc, id);

create table if not exists public.room_title_ratings (
  title_id uuid not null references public.room_titles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  primary key (title_id, user_id)
);

create or replace function public.cineduo_miembro_favoritos(p_room_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.rooms r
    where r.id = p_room_id
      and r.redirect_room_id is null
      and r.guest_id is not null
      and (r.owner_id = (select auth.uid()) or r.guest_id = (select auth.uid()))
  );
$$;

alter table public.room_titles enable row level security;
alter table public.room_title_ratings enable row level security;

revoke all on public.room_titles, public.room_title_ratings from anon, authenticated;
grant select on public.room_titles, public.room_title_ratings to authenticated;

drop policy if exists room_titles_read on public.room_titles;
create policy room_titles_read on public.room_titles for select to authenticated
  using (public.cineduo_miembro_favoritos(room_id));

drop policy if exists room_title_ratings_read on public.room_title_ratings;
create policy room_title_ratings_read on public.room_title_ratings for select to authenticated
  using (exists (
    select 1 from public.room_titles t where t.id = title_id
      and public.cineduo_miembro_favoritos(t.room_id)
  ));

create or replace function public.cineduo_nombres_favoritos(p_room_id uuid)
returns table(user_id uuid, display_name text)
language sql stable security definer set search_path = ''
as $$
  select p.id, coalesce(nullif(btrim(p.display_name), ''), 'Sin nombre')::text
  from public.rooms r
  join public.profiles p on p.id in (r.owner_id, r.guest_id)
  where r.id = p_room_id and public.cineduo_miembro_favoritos(r.id);
$$;

-- Una sola transacción por operación. Los bloqueos serializan cambios al mismo título.
create or replace function public.cineduo_modificar_favorito(
  p_room_id uuid,
  p_media_type text,
  p_tmdb_id integer,
  p_accion text,
  p_title text default null,
  p_poster_path text default null,
  p_rating integer default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_titulo public.room_titles%rowtype;
begin
  perform 1 from public.rooms r
  where r.id = p_room_id and r.redirect_room_id is null
    and r.guest_id is not null
    and (r.owner_id = v_usuario or r.guest_id = v_usuario)
  for share;
  if not found then
    raise exception 'No tienes acceso a esta sala.' using errcode = '42501';
  end if;

  if p_media_type not in ('movie', 'tv') or p_media_type is null
    or p_tmdb_id is null or p_tmdb_id <= 0 then
    raise exception 'Título inválido.' using errcode = '22023';
  end if;

  if p_accion = 'agregar' then
    insert into public.room_titles(room_id, media_type, tmdb_id, title, poster_path, added_by)
    values (p_room_id, p_media_type, p_tmdb_id, btrim(p_title), p_poster_path, v_usuario)
    on conflict (room_id, media_type, tmdb_id) do nothing;
    return;
  end if;

  select * into v_titulo from public.room_titles
  where room_id = p_room_id and media_type = p_media_type and tmdb_id = p_tmdb_id
  for update;

  if not found then
    if p_accion = 'quitar' then return; end if;
    raise exception 'El título ya no está en la lista.' using errcode = '22023';
  end if;

  case p_accion
    when 'quitar' then
      if v_titulo.watched_at is not null then
        raise exception 'Devuelve el título a Por ver antes de quitarlo.' using errcode = '22023';
      end if;
      delete from public.room_titles where id = v_titulo.id;
    when 'visto' then
      update public.room_titles set watched_at = coalesce(watched_at, now()) where id = v_titulo.id;
    when 'pendiente' then
      update public.room_titles set watched_at = null where id = v_titulo.id;
    when 'calificar' then
      if v_titulo.watched_at is null or p_rating is null or p_rating not between 1 and 5 then
        raise exception 'Marca el título como visto y elige de 1 a 5 estrellas.' using errcode = '22023';
      end if;
      insert into public.room_title_ratings(title_id, user_id, rating)
      values (v_titulo.id, v_usuario, p_rating)
      on conflict (title_id, user_id) do update set rating = excluded.rating;
    else
      raise exception 'Acción inválida.' using errcode = '22023';
  end case;
end;
$$;

revoke all on function public.cineduo_miembro_favoritos(uuid) from public, anon;
revoke all on function public.cineduo_nombres_favoritos(uuid) from public, anon;
revoke all on function public.cineduo_modificar_favorito(uuid, text, integer, text, text, text, integer) from public, anon;
grant execute on function public.cineduo_miembro_favoritos(uuid) to authenticated;
grant execute on function public.cineduo_nombres_favoritos(uuid) to authenticated;
grant execute on function public.cineduo_modificar_favorito(uuid, text, integer, text, text, text, integer) to authenticated;

commit;
