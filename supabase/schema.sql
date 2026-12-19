-- Apex production schema (Postgres / Supabase). Mirrors lib/types.ts.
-- Every user-owned table has RLS so users can only read/write their own rows.
create extension if not exists "pgcrypto";

create table profiles (
  user_id uuid primary key references auth.users on delete cascade,
  first_name text not null, age int check (age between 13 and 100), sex text check (sex in ('male','female')),
  height_cm numeric check (height_cm between 120 and 230), start_weight_kg numeric, target_weight_kg numeric,
  country text, units text default 'metric', activity text, steps int, sleep_hours numeric,
  physique_now text, physique_goal text, improve_areas text, experience jsonb, preferences jsonb,
  health jsonb, injury_flags text[] default '{}', nutrition_prefs jsonb, gym_id uuid,
  equipment text[] default '{}', kcal_adjust int default 0, created_at timestamptz default now(), updated_at timestamptz default now()
);
create table goals (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  primary_goal text not null, secondary_goal text, goals text[], focus_muscles text[], deadline_months int, event text,
  est_weeks int, confidence text, created_at timestamptz default now());
create table gym_locations (id uuid primary key default gen_random_uuid(), name text not null, branch text, city text, country text,
  place_id text unique, created_by uuid references auth.users, is_public boolean default false);
create table gym_equipment (gym_id uuid references gym_locations on delete cascade, equipment text, confirmed_by int default 1, primary key (gym_id, equipment));
create table exercises (id text primary key, name text not null, primary_muscles text[], secondary_muscles text[], equipment text[],
  kind text, pattern text, level text, stress text[], instructions text[], cues text[], mistakes text[], media_url text);
create table workout_programmes (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  split text, days_per_week int, schedule int[], days jsonb not null, rationale text[], is_active boolean default true, created_at timestamptz default now());
create table custom_workouts (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, name text, workout jsonb);
create table workout_sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  workout_name text, started_at timestamptz not null, finished_at timestamptz, feeling int check (feeling between 1 and 5), notes text);
create table exercise_sets (id bigserial primary key, session_id uuid not null references workout_sessions on delete cascade,
  user_id uuid not null references auth.users on delete cascade, exercise_id text references exercises, set_number int,
  weight_kg numeric check (weight_kg >= 0), reps int check (reps >= 0), completed boolean, rir int, note text);
create table nutrition_targets (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  kcal int, protein_g int, carbs_g int, fat_g int, fibre_g int, water_l numeric, reason text, valid_from date default current_date);
create table food_entries (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  date date not null, meal text, name text, grams numeric, kcal numeric, protein numeric, carbs numeric, fat numeric, source text);
create table recipes (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  title text, ingredients jsonb, steps text[], kcal int, protein int, carbs int, fat int, tags text[]);
create table meal_plans (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, week_start date, plan jsonb);
create table body_measurements (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  date date not null, weight_kg numeric, waist numeric, chest numeric, arm numeric, thigh numeric, hips numeric);
create table progress_photos (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  date date, storage_path text not null); -- private bucket 'progress-photos', path prefixed with user_id
create table habits (user_id uuid references auth.users on delete cascade, date date, sleep_h numeric, water_l numeric, steps int, energy int, soreness int, primary key (user_id, date));
create table coaching_reports (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  week_start date, summary text, findings jsonb, kcal_adjust int, applied boolean default false, created_at timestamptz default now());
create table milestones (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  key text, label text, achieved_at timestamptz, unique (user_id, key));

do $$ declare t text; begin
  foreach t in array array['goals','workout_programmes','custom_workouts','workout_sessions','exercise_sets','nutrition_targets','food_entries','recipes','meal_plans','body_measurements','progress_photos','habits','coaching_reports','milestones'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy own_rows on %I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop; end $$;
alter table profiles enable row level security;
create policy own_profile on profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
alter table gym_locations enable row level security;
create policy read_gyms on gym_locations for select using (is_public or created_by = auth.uid());
create policy add_gyms on gym_locations for insert with check (created_by = auth.uid());
alter table exercises enable row level security; create policy read_ex on exercises for select using (true);
-- Storage: create private bucket 'progress-photos' with policy: (storage.foldername(name))[1] = auth.uid()::text
create index on exercise_sets (user_id, exercise_id); create index on food_entries (user_id, date); create index on body_measurements (user_id, date);
