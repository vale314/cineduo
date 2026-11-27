begin;

alter table public.rooms
  add column redirect_room_id uuid references public.rooms(id) on delete cascade,
  add constraint rooms_no_redirigir_a_si_misma
    check (redirect_room_id is distinct from id);

with parejas as (
  select
    sala.id,
    first_value(sala.id) over (
      partition by
        least(sala.owner_id, sala.guest_id),
        greatest(sala.owner_id, sala.guest_id)
      order by
        (select count(*) from public.room_preferences as p where p.room_id = sala.id) desc,
        sala.created_at desc,
        sala.id
    ) as sala_principal
  from public.rooms as sala
  where sala.guest_id is not null
)
update public.rooms as sala
set redirect_room_id = parejas.sala_principal
from parejas
where sala.id = parejas.id
  and parejas.id <> parejas.sala_principal;

insert into public.room_preferences (room_id, user_id, country_code, provider_ids)
select distinct on (sala.redirect_room_id, p.user_id)
  sala.redirect_room_id, p.user_id, p.country_code, p.provider_ids
from public.rooms as sala
join public.room_preferences as p on p.room_id = sala.id
where sala.redirect_room_id is not null
order by sala.redirect_room_id, p.user_id, sala.created_at desc, sala.id
on conflict (room_id, user_id) do nothing;

create unique index rooms_una_por_pareja
  on public.rooms (least(owner_id, guest_id), greatest(owner_id, guest_id))
  where guest_id is not null and redirect_room_id is null;

create or replace function public.join_room(code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  usuario uuid := auth.uid();
  sala public.rooms%rowtype;
  destino uuid;
begin
  if usuario is null then
    raise exception 'Se requiere sesión';
  end if;

  select * into sala
  from public.rooms
  where invite_code = upper(trim(code))
  for update;

  if not found then return null; end if;

  if sala.redirect_room_id is not null then
    select activa.id into destino
    from public.rooms as activa
    where activa.id = sala.redirect_room_id
      and activa.redirect_room_id is null
      and usuario in (activa.owner_id, activa.guest_id);

    return destino;
  end if;

  if usuario in (sala.owner_id, sala.guest_id) then return sala.id; end if;
  if sala.guest_id is not null then return null; end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      least(sala.owner_id, usuario)::text || ':' ||
      greatest(sala.owner_id, usuario)::text,
      0
    )
  );

  select activa.id into destino
  from public.rooms as activa
  where activa.guest_id is not null
    and activa.redirect_room_id is null
    and least(activa.owner_id, activa.guest_id) = least(sala.owner_id, usuario)
    and greatest(activa.owner_id, activa.guest_id) = greatest(sala.owner_id, usuario);

  if destino is not null then
    update public.rooms set redirect_room_id = destino where id = sala.id;
    return destino;
  end if;

  update public.rooms set guest_id = usuario where id = sala.id;
  return sala.id;
end;
$$;

commit;