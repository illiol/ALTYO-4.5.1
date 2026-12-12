-- Migration v4.2 conservée pour compatibilité ascendante
create table if not exists public.altyo_tracks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  distance_km numeric,
  elevation_gain_m integer,
  max_ele_m integer,
  gpx_data jsonb,
  created_at timestamptz default now()
);

alter table public.altyo_tracks enable row level security;

do $$ begin
  create policy "Users manage own tracks"
    on public.altyo_tracks
    for all
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);
exception when duplicate_object then null;
end $$;
