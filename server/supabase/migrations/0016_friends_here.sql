-- Friends were here (Lumesa+). Run after 0014 (and 0015 when payments is in). Safe to run more than once.
--
-- When you scan a place, Lumesa shows which friends have eaten there and what they had:
-- "Anna was here, she had the ossobuco and loved it."
--
-- Friends are the people you sit at a table with (crews, see 0005). Nothing is shared unless a
-- person switches it on in Settings: share_visits starts off for everyone. Nobody is notified;
-- a friend's visit only shows up when you open the same place yourself. Switching sharing off
-- hides every earlier visit at once, because the check is made on each ask.

alter table profiles add column if not exists share_visits boolean not null default false;

-- Which place a visit was at. Plain text, not foreign keys: the app sends what it knows, and a
-- menu that was saved by name only must never make a visit fail to sync.
--   menu_ref  the restaurant id the app had for the menu
--   scan_ref  the id of the scan itself (menus.id), which follows the menu when it is moved to
--             its real place afterwards (link_menu in 0007)
alter table visits add column if not exists menu_ref text;
alter table visits add column if not exists scan_ref text;
create index if not exists visits_menu_ref on visits (menu_ref) where menu_ref is not null;
create index if not exists visits_scan_ref on visits (scan_ref) where scan_ref is not null;

/**
 * p_scan, when the app has it, is the scan it just made: once that scan has been moved to its
 * real place, its restaurant wins over the one the app was first told.
 *
 * Friends who shared their visits and have eaten at this restaurant: each one's latest visit
 * in the last two years, newest first, at most five. Only names and the dish they ordered,
 * never their taste or anything else. Returns [{name, dish, verdict, at}].
 */
drop function if exists friends_here(uuid);
create or replace function friends_here(p_restaurant uuid, p_scan uuid default null) returns jsonb
language sql stable security definer set search_path = public as $$
  with target as (
    select coalesce((select restaurant_id from menus where id = p_scan), p_restaurant) as id
  ),
  friends as (
    select distinct other.user_id
    from crew_members mine join crew_members other on other.crew_id = mine.crew_id
    where mine.user_id = auth.uid() and other.user_id <> auth.uid()
  ),
  scans as (
    select id::text as id from menus where restaurant_id = (select id from target)
  ),
  latest as (
    select distinct on (v.user_id) v.user_id, v.created_at, v.verdict,
      coalesce(v.picks -> v.chosen ->> 'name', v.picks -> 0 ->> 'name') as dish
    from visits v
    join friends f on f.user_id = v.user_id
    join profiles p on p.user_id = v.user_id and p.share_visits
    where v.created_at > now() - interval '2 years'
      and (v.menu_ref in ((select id from target)::text, p_restaurant::text) or v.scan_ref in (select id from scans))
    order by v.user_id, v.created_at desc
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'name', coalesce(nullif(trim(p.name), ''), p.handle),
      'dish', l.dish, 'verdict', l.verdict, 'at', l.created_at
    ) order by l.created_at desc), '[]')
  from (select * from latest order by created_at desc limit 5) l
  join profiles p on p.user_id = l.user_id
  where coalesce(nullif(trim(p.name), ''), p.handle) is not null and l.dish is not null;
$$;

revoke all on function friends_here(uuid, uuid) from public, anon;
grant execute on function friends_here(uuid, uuid) to authenticated;

-- The switch, off until you turn it on.
insert into features (key, state, note) values
  ('friendsHere', 'off', 'Lumesa+: friends who shared their visits show up when you scan the same place')
on conflict (key) do nothing;
