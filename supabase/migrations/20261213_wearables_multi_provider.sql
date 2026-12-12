-- Supabase Multi-Provider Wearables & Strava Schema
create table if not exists public.wearable_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  provider_user_id text,
  access_token text not null,
  refresh_token text,
  expires_at timestamptz,
  scopes text[],
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, provider)
);

create table if not exists public.unified_activities (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  provider_activity_id text not null,
  sport_type text not null,
  name text,
  start_time timestamptz not null,
  end_time timestamptz not null,
  duration_seconds integer not null,
  moving_time_seconds integer,
  distance_meters double precision,
  elevation_gain_meters double precision,
  calories_kcal integer,
  avg_heart_rate_bpm double precision,
  max_heart_rate_bpm double precision,
  avg_power_watts double precision,
  avg_cadence double precision,
  avg_speed_mps double precision,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  unique(user_id, provider, provider_activity_id)
);

create table if not exists public.unified_daily_biometrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  date date not null,
  resting_heart_rate_bpm double precision,
  hrv_rmssd_ms double precision,
  sleep_duration_seconds integer,
  sleep_score integer,
  recovery_or_readiness_score integer,
  steps integer,
  spo2_percent double precision,
  stress_level double precision,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  unique(user_id, provider, date)
);

alter table public.wearable_connections enable row level security;
alter table public.unified_activities enable row level security;
alter table public.unified_daily_biometrics enable row level security;

create policy "Users manage own wearable_connections" on public.wearable_connections
  for all using (auth.uid() = user_id);
create policy "Users view own unified_activities" on public.unified_activities
  for all using (auth.uid() = user_id);
create policy "Users view own unified_daily_biometrics" on public.unified_daily_biometrics
  for all using (auth.uid() = user_id);
