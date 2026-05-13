-- Restaurants (tenants)
create table restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  address text,
  city text default 'Amsterdam',
  country text default 'NL',
  brand_primary_color text default '#C0492A',
  logo_url text,
  owner_email text not null,
  subscription_status text default 'trial' check (subscription_status in ('trial','active','past_due','cancelled')),
  pilot_until timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at timestamptz default now()
);

-- Dishes
create table dishes (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null,
  description text,
  price decimal(10,2),
  category text check (category in ('starter','main','dessert','side','drink_wine','drink_cocktail','drink_beer','drink_nonalc','other')),
  flavor_tags text[] default '{}',
  dietary_tags text[] default '{}',
  hunger_fit text default 'medium' check (hunger_fit in ('light','medium','hungry')),
  pairing_dish_ids uuid[] default '{}',
  ingredients text[] default '{}',
  is_active boolean default true,
  display_order int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index dishes_restaurant_idx on dishes(restaurant_id);
create index dishes_category_idx on dishes(category);

-- Quiz sessions
create table quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  diner_intent text check (diner_intent in ('drinks','dinner','both')),
  hunger_level text,
  vibe_tags text[] default '{}',
  avoid_tags text[] default '{}',
  recommended_dish_ids uuid[] default '{}',
  ordered_dish_ids uuid[] default '{}',
  ordered_at timestamptz,
  device_hash text,
  created_at timestamptz default now()
);
create index quiz_restaurant_idx on quiz_sessions(restaurant_id);
create index quiz_created_idx on quiz_sessions(created_at);

-- Owners
create table owners (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  role text default 'owner' check (role in ('owner','staff')),
  created_at timestamptz default now()
);

-- Weekly insights cache
create table insights (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  week_of date not null,
  cravings_gap jsonb default '[]',
  bev_attach_rate decimal(5,2),
  top_recommended jsonb default '[]',
  hidden_heroes jsonb default '[]',
  total_quizzes int default 0,
  created_at timestamptz default now(),
  unique(restaurant_id, week_of)
);

-- Ingredient definitions cache
create table ingredient_definitions (
  id uuid primary key default gen_random_uuid(),
  ingredient text unique not null,
  language text default 'en',
  definition text not null,
  created_at timestamptz default now()
);
create index ingredient_lookup on ingredient_definitions(lower(ingredient), language);

-- Waiter signals
create table waiter_signals (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  quiz_session_id uuid references quiz_sessions(id),
  table_identifier text,
  signal_type text default 'ready_to_order',
  acknowledged boolean default false,
  created_at timestamptz default now()
);

-- Pilot application leads from marketing site
create table pilot_applications (
  id uuid primary key default gen_random_uuid(),
  restaurant_name text not null,
  contact_email text not null,
  contact_name text,
  phone text,
  city text,
  created_at timestamptz default now()
);

-- RLS
alter table restaurants enable row level security;
alter table dishes enable row level security;
alter table quiz_sessions enable row level security;
alter table owners enable row level security;
alter table insights enable row level security;
alter table ingredient_definitions enable row level security;
alter table waiter_signals enable row level security;
alter table pilot_applications enable row level security;

-- Public read for the consumer quiz
create policy "public_read_restaurants" on restaurants for select using (true);
create policy "public_read_dishes" on dishes for select using (is_active = true);
create policy "public_read_ingredients" on ingredient_definitions for select using (true);
create policy "public_insert_quiz" on quiz_sessions for insert with check (true);
create policy "public_insert_signal" on waiter_signals for insert with check (true);
create policy "public_insert_pilot" on pilot_applications for insert with check (true);

-- Owners full access to their restaurant
create policy "owner_full_access_restaurant" on restaurants for all using (
  id in (select restaurant_id from owners where email = auth.jwt() ->> 'email')
);
create policy "owner_full_access_dishes" on dishes for all using (
  restaurant_id in (select restaurant_id from owners where email = auth.jwt() ->> 'email')
);
create policy "owner_read_quiz" on quiz_sessions for select using (
  restaurant_id in (select restaurant_id from owners where email = auth.jwt() ->> 'email')
);
create policy "owner_read_insights" on insights for select using (
  restaurant_id in (select restaurant_id from owners where email = auth.jwt() ->> 'email')
);
create policy "owner_read_signals" on waiter_signals for all using (
  restaurant_id in (select restaurant_id from owners where email = auth.jwt() ->> 'email')
);
