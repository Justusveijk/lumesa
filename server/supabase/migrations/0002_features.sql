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
