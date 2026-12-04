-- Accounts: each person can read and write only their own profile and visits.
-- Paste into the Supabase SQL editor and run. Safe to run more than once.

alter table visits add column if not exists client_id text;
alter table visits add column if not exists place text;
alter table visits add column if not exists mood jsonb;
alter table visits add column if not exists took_drink boolean;
create unique index if not exists visits_client on visits (user_id, client_id);

drop policy if exists "own profile" on profiles;
create policy "own profile" on profiles for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own visits" on visits;
create policy "own visits" on visits for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Menus the reader has seen. Only the server writes here (no policies for the app).
alter table restaurants add column if not exists name_key text;
create index if not exists restaurants_name_key on restaurants (name_key);
alter table menus drop constraint if exists menus_source_check;
alter table menus add constraint menus_source_check check (source in ('scan', 'pdf', 'web', 'owner'));
alter table menus add column if not exists sharing boolean not null default false;

-- Handy views for your own statistics in the table editor. Counts only, no people.
create or replace view stats_daily as
  select date_trunc('day', created_at)::date as day,
         count(*) as picks,
         count(*) filter (where verdict = 'right') as right_calls,
         count(*) filter (where verdict = 'wrong') as wrong_calls,
         count(*) filter (where took_drink) as drinks_taken,
         count(distinct user_id) as people
  from visits group by 1 order by 1 desc;

create or replace view stats_places as
  select r.name, count(m.id) as scans, max(m.scanned_at) as last_scanned
  from restaurants r left join menus m on m.restaurant_id = r.id
  group by r.id, r.name order by scans desc;
