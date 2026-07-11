-- MESA V1 schema (final spec §5). Fresh build — supersedes the earlier "v2" schema.
-- Every table carries created_at timestamptz default now().
-- Secrets never touch this file. RLS is enabled on every table.

-- Clean slate: drop any tables left from the superseded schema.
drop table if exists waiter_signals cascade;
drop table if exists insights cascade;
drop table if exists ingredient_definitions cascade;
drop table if exists owners cascade;
drop table if exists recommendations cascade;
drop table if exists quiz_sessions cascade;
drop table if exists pairings cascade;
drop table if exists allergen_confirmations cascade;
drop table if exists tag_orders cascade;
drop table if exists ingredient_explanations cascade;
drop table if exists pilot_applications cascade;
drop table if exists dishes cascade;
drop table if exists restaurants cascade;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users not null,
  name text not null,
  slug text unique not null,
  address text,
  city text,
  cuisine text,
  tag_material text check (tag_material in ('steel','wood','recycled')),
  table_count int,
  status text not null default 'onboarding' check (status in ('onboarding','live','paused')),
  went_live_at timestamptz,
  -- onboarding progress so a chef can close the laptop mid-flow and resume (spec §9)
  onboarding_step int not null default 1,
  created_at timestamptz default now()
);

create table dishes (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references restaurants on delete cascade not null,
  name text not null,
  description text,
  price numeric(8,2),
  category text not null check (category in ('starter','main','dessert','side','drink','snack')),
  flavour_tags jsonb not null default '{}',
  diet_flags jsonb not null default '{}',
  -- Key recognisable ingredients for the diner ingredient tooltips (spec §10).
  ingredients text[] not null default '{}',
  is_active boolean not null default true,
  parse_confidence text default 'high' check (parse_confidence in ('high','low')),
  sort_order int,
  -- Raw AI allergen suggestion {allergen: {present, confidence}} kept so the
  -- review screen is resumable (spec §9). The confirmed audit trail lives in
  -- allergen_confirmations; this is only the pre-confirmation suggestion.
  ai_allergens jsonb not null default '{}',
  -- Set true when the chef signs off every allergen; edits void it (spec §9).
  -- Backs the go-live gate and the review progress line.
  allergens_confirmed boolean not null default false,
  created_at timestamptz default now()
);
create index dishes_restaurant_idx on dishes(restaurant_id);

create table allergen_confirmations (
  id uuid primary key default gen_random_uuid(),
  dish_id uuid references dishes on delete cascade not null,
  allergen text not null check (allergen in (
    'gluten','crustaceans','eggs','fish','peanuts','soybeans','milk','nuts',
    'celery','mustard','sesame','sulphites','lupin','molluscs')),
  present boolean not null,
  ai_suggested boolean not null,
  confirmed_by uuid references auth.users not null,
  confirmed_at timestamptz not null default now(),
  created_at timestamptz default now(),
  unique (dish_id, allergen)
);

create table pairings (
  id uuid primary key default gen_random_uuid(),
  dish_id uuid references dishes on delete cascade not null,
  drink_dish_id uuid references dishes on delete cascade not null,
  note text,
  created_at timestamptz default now()
);

create table quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references restaurants not null,
  answers jsonb not null,
  locale text,
  created_at timestamptz default now()
);
create index quiz_sessions_restaurant_idx on quiz_sessions(restaurant_id);
create index quiz_sessions_created_idx on quiz_sessions(created_at);

create table recommendations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references quiz_sessions on delete cascade not null,
  dish_id uuid references dishes not null,
  rank int not null check (rank in (1,2,3)),
  reasoning text,
  pairing_dish_id uuid references dishes,
  created_at timestamptz default now()
);

create table pilot_applications (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  source text default 'landing',
  created_at timestamptz default now()
);

create table tag_orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references restaurants not null,
  material text not null,
  quantity int not null,
  status text not null default 'requested',
  created_at timestamptz default now()
);

-- Ingredient explanations cache for the diner flow (spec §10:
-- "tappable unfamiliar-ingredient explanations, cached per ingredient per restaurant").
-- Not in §5's list but required by §10. Written/read via the service role only.
create table ingredient_explanations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references restaurants on delete cascade not null,
  ingredient text not null,
  explanation text not null,
  created_at timestamptz default now(),
  unique (restaurant_id, ingredient)
);

-- ---------------------------------------------------------------------------
-- Row Level Security (spec §3, §5)
-- Owners reach only their own rows (owner_id = auth.uid(), joined through
-- restaurant/dish where needed). quiz_sessions, recommendations,
-- pilot_applications, ingredient_explanations, tag_orders are reached by the
-- server via the service role, which bypasses RLS — so no anon policies exist
-- and the anon key can never read across tenants.
-- ---------------------------------------------------------------------------

alter table restaurants enable row level security;
alter table dishes enable row level security;
alter table allergen_confirmations enable row level security;
alter table pairings enable row level security;
alter table quiz_sessions enable row level security;
alter table recommendations enable row level security;
alter table pilot_applications enable row level security;
alter table tag_orders enable row level security;
alter table ingredient_explanations enable row level security;

create policy owner_all_restaurants on restaurants
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy owner_all_dishes on dishes
  for all
  using (restaurant_id in (select id from restaurants where owner_id = auth.uid()))
  with check (restaurant_id in (select id from restaurants where owner_id = auth.uid()));

create policy owner_all_allergen_confirmations on allergen_confirmations
  for all
  using (dish_id in (
    select d.id from dishes d
    join restaurants r on r.id = d.restaurant_id
    where r.owner_id = auth.uid()))
  with check (dish_id in (
    select d.id from dishes d
    join restaurants r on r.id = d.restaurant_id
    where r.owner_id = auth.uid()));

create policy owner_all_pairings on pairings
  for all
  using (dish_id in (
    select d.id from dishes d
    join restaurants r on r.id = d.restaurant_id
    where r.owner_id = auth.uid()))
  with check (dish_id in (
    select d.id from dishes d
    join restaurants r on r.id = d.restaurant_id
    where r.owner_id = auth.uid()));

create policy owner_all_tag_orders on tag_orders
  for all
  using (restaurant_id in (select id from restaurants where owner_id = auth.uid()))
  with check (restaurant_id in (select id from restaurants where owner_id = auth.uid()));

-- Owners may read their own reporting data (sessions + recommendations).
create policy owner_read_quiz_sessions on quiz_sessions
  for select
  using (restaurant_id in (select id from restaurants where owner_id = auth.uid()));

create policy owner_read_recommendations on recommendations
  for select
  using (session_id in (
    select qs.id from quiz_sessions qs
    join restaurants r on r.id = qs.restaurant_id
    where r.owner_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- Storage: private bucket for uploaded menu files (spec §9 step 2). Reads and
-- writes go through the service role in /api/menu/parse, so no anon storage
-- policies are needed and the bucket stays private.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('menus', 'menus', false)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Retention (spec §5): quiz_sessions store no PII and are purged after 90 days.
-- V1 has no cron; run this periodically (Supabase scheduled function / manual).
-- ---------------------------------------------------------------------------
-- delete from quiz_sessions where created_at < now() - interval '90 days';
