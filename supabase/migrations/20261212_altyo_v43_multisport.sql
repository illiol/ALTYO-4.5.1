-- Migration ALTYO v4.3 : Plateforme multi-utilisateurs de coaching multisport
create table if not exists public.altyo_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  primary_sport text default 'running',
  level text default 'intermediaire',
  weekly_hours_target numeric default 5,
  max_hr integer,
  resting_hr integer,
  vma_kmh numeric,
  ftp_watts integer,
  coach_style text default 'analytique',
  physical_limitations text,
  equipment text,
  updated_at timestamptz default now()
);

create table if not exists public.altyo_programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  sport text not null,
  goal_date date not null,
  days_per_week integer not null,
  weekly_hours numeric not null,
  limitations text,
  equipment text,
  created_at timestamptz default now()
);

create table if not exists public.altyo_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  program_id uuid references public.altyo_programs(id) on delete set null,
  session_date date not null,
  sport text not null,
  title text not null,
  session_type text,
  phase text,
  target_duration_min integer,
  target_distance_km numeric,
  intensity_zone text,
  target_load integer,
  status text default 'planned',
  completed_activity_id uuid
);

create table if not exists public.altyo_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  sport text not null,
  activity_date date not null,
  duration_sec integer not null,
  distance_km numeric not null,
  elevation_gain_m integer default 0,
  elevation_loss_m integer default 0,
  max_ele_m integer,
  min_ele_m integer,
  avg_speed_kmh numeric,
  avg_hr integer,
  avg_power integer,
  training_load integer,
  source text not null,
  track_hash text not null,
  points jsonb,
  splits jsonb,
  created_at timestamptz default now(),
  unique (user_id, track_hash)
);

create table if not exists public.altyo_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  sport text not null,
  title text not null,
  target_value numeric not null,
  current_value numeric default 0,
  unit text not null,
  deadline date,
  completed boolean default false
);

create table if not exists public.altyo_wearable_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  access_token_encrypted text,
  refresh_token_encrypted text,
  expires_at timestamptz,
  last_sync_at timestamptz,
  status text default 'disconnected',
  unique (user_id, provider)
);

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'altyo_profiles',
    'altyo_programs',
    'altyo_sessions',
    'altyo_activities',
    'altyo_goals',
    'altyo_wearable_connections'
  ] loop
    execute format('alter table public.%I enable row level security;', tbl);
    begin
      execute format(
        'create policy "Isolate %I by user" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id);',
        tbl,
        tbl
      );
    exception when undefined_column then
      -- altyo_profiles uses id = auth.uid()
      execute format(
        'create policy "Isolate %I by id" on public.%I for all using (auth.uid() = id) with check (auth.uid() = id);',
        tbl,
        tbl
      );
    when duplicate_object then null;
    end;
  end loop;
end $$;
