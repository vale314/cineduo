alter table public.room_preferences
  add column if not exists is_ready boolean not null default false;