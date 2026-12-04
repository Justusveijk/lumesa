-- Paste this whole file into the Supabase SQL editor and press Run. Safe to run more than once.
-- Lumesa's shared data. Nothing in version one of the app writes here yet;
-- these tables are the slots for the features that come next.

-- Every restaurant anyone has scanned. One row per place.
create table if not exists restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  lat double precision,              -- for the map
  lng double precision,
  first_scanned_by uuid,             -- "you lit this first"
  claimed_by uuid,                   -- set when the owner takes over: the "verified" badge
  created_at timestamptz not null default now()
);

-- The menu as last read. Kept per restaurant so a place only needs scanning once.
create table if not exists menus (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants (id) on delete cascade,
  source text not null check (source in ('scan', 'web', 'owner')),
  dishes jsonb not null,             -- the same shape the app's engine uses
  scanned_at timestamptz not null default now()   -- ask for a re-scan after two months
);
create index if not exists menus_restaurant on menus (restaurant_id, scanned_at desc);

-- A person's taste, so it follows them to a new phone. Written only for signed-in users.
create table if not exists profiles (
  user_id uuid primary key,
  name text,
  handle text unique,                -- how friends find each other
  taste jsonb not null default '{}', -- weights, food rules and the free-text note
  student_verified_at timestamptz,   -- student pricing: one discount per verified address
  updated_at timestamptz not null default now()
);

-- One row per visit: what Lumesa picked, what the person ordered, and whether it was right.
-- With consent, this is also what restaurants' statistics are built from.
create table if not exists visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  restaurant_id uuid references restaurants (id) on delete set null,
  picks jsonb not null,
  chosen int not null default 0,
  verdict text check (verdict in ('right', 'wrong')),
  reason text,
  created_at timestamptz not null default now()
);

-- A table people open after the reveal (at most 12 seats).
create table if not exists tables (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null,
  restaurant_id uuid references restaurants (id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists table_seats (
  table_id uuid not null references tables (id) on delete cascade,
  user_id uuid not null,
  picks jsonb,
  primary key (table_id, user_id)
);

-- Free picks already used on a device, so reinstalling doesn't hand them out again.
-- Pair this with Apple's DeviceCheck.
create table if not exists device_picks (
  device_token text primary key,
  used int not null default 0,
  updated_at timestamptz not null default now()
);

alter table restaurants enable row level security;
alter table menus enable row level security;
alter table profiles enable row level security;
alter table visits enable row level security;
alter table tables enable row level security;
alter table table_seats enable row level security;
alter table device_picks enable row level security;
-- No policies yet on purpose: with row level security on and no policies, only the
-- server (service role) can read or write. Add policies when each feature ships.
-- Feature switches. Edit `state` in the Supabase table editor to turn a feature
-- off (everyone sees "working on it"), beta (only phones with a beta code), or on (everyone).
create table if not exists features (
  key text primary key,
  state text not null default 'off' check (state in ('off', 'beta', 'on')),
  note text
);

insert into features (key, note) values
  ('map', 'Lamps on a map for every place visited'),
  ('friends', 'Find friends, compare taste'),
  ('toTry', 'The shared "we should try this next" list'),
  ('whereWhat', 'Swipe real dishes nearby to choose where and what'),
  ('table', 'Shared table after the reveal, with go halves'),
  ('palate', 'Per-cuisine taste tests'),
  ('wrapped', 'The yearly recap'),
  ('invite', 'Invite a friend, both get a free pick')
on conflict (key) do nothing;

-- Codes that give a phone beta access. Add a row to invite testers; set active to false to close it.
create table if not exists beta_codes (
  code text primary key,          -- store in lower case
  active boolean not null default true,
  note text
);

alter table features enable row level security;
alter table beta_codes enable row level security;

-- The features that already work on the phone start in beta.
update features set state = 'beta' where key in ('map', 'toTry', 'whereWhat', 'palate', 'wrapped') and state = 'off';

-- A first beta code. Change it, or add more rows, in the table editor.
insert into beta_codes (code, note) values ('lamp', 'First testers') on conflict (code) do nothing;
