-- Menus ready before anyone scans. Run after 0010. Safe to run more than once.
--
-- When someone opens Lumesa in an area nobody has been in yet, the server looks up a handful of
-- restaurants there and tries to find each one's menu online (functions/nearby). Those menus are
-- kept like any other, marked 'web', and the app can show "ready near you".
-- Nothing happens until the `nearby` switch below is set to 'beta' or 'on'.

insert into features (key, state, note) values
  ('nearby', 'off', 'Menus found online for restaurants near a person, ready before they scan')
on conflict (key) do nothing;

-- Where a web menu was found, so it can be checked.
alter table menus add column if not exists source_url text;

-- One row per area that has been looked at. A cell is a square of 0.1 degree: about 11 by 7 km
-- in the Netherlands, so a city centre is one or two cells. No person is stored with it.
create table if not exists warm_areas (
  cell text primary key,                 -- "52.4,4.9"
  lat double precision not null,
  lng double precision not null,
  state text not null default 'busy' check (state in ('busy', 'done')),
  tried int not null default 0,          -- restaurants looked up, all rounds together
  found int not null default 0,          -- menus found
  asked_at timestamptz not null default now(),
  done_at timestamptz
);
alter table warm_areas enable row level security;   -- no policies: only the server reads and writes

/**
 * Takes an area for looking up, so two phones never start the same work. True when the caller
 * should do it: the area is new, an earlier try got stuck for over an hour, or the last round
 * was more than 30 days ago (then a next handful of restaurants gets its turn).
 */
create or replace function claim_area(p_cell text, p_lat double precision, p_lng double precision) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into warm_areas (cell, lat, lng) values (p_cell, p_lat, p_lng) on conflict (cell) do nothing;
  get diagnostics n = row_count;
  if n = 1 then return true; end if;
  update warm_areas set state = 'busy', asked_at = now()
    where cell = p_cell
      and ((state = 'busy' and asked_at < now() - interval '1 hour') or (state = 'done' and done_at < now() - interval '30 days'));
  get diagnostics n = row_count;
  return n = 1;
end $$;

create or replace function finish_area(p_cell text, p_tried int, p_found int) returns void
language sql security definer set search_path = public as $$
  update warm_areas set state = 'done', done_at = now(), tried = tried + greatest(p_tried, 0), found = found + greatest(p_found, 0) where cell = p_cell;
$$;

/** Which of these Apple Maps places already have a menu. */
create or replace function have_menus(p_ids text[]) returns setof text
language sql stable security definer set search_path = public as $$
  select r.place_id from restaurants r
    where r.place_id = any (p_ids) and exists (select 1 from menus m where m.restaurant_id = r.id);
$$;

/**
 * Restaurants with a menu around a spot (about 7 km each way), nearest first.
 * A scanned menu wins over one found online; within that, the newest.
 */
create or replace function menus_near(p_lat double precision, p_lng double precision, p_max int default 12) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(t.x order by t.dist), '[]'::jsonb) from (
    select jsonb_build_object('id', r.id, 'name', r.name, 'address', coalesce(r.address, ''), 'lat', r.lat, 'lng', r.lng,
             'source', m.source, 'readAt', m.scanned_at) as x,
           power(r.lat - p_lat, 2) + power((r.lng - p_lng) * cos(radians(p_lat)), 2) as dist
    from restaurants r
    cross join lateral (
      select source, scanned_at from menus where restaurant_id = r.id order by (source = 'web'), scanned_at desc limit 1
    ) m
    where r.lat between p_lat - 0.065 and p_lat + 0.065
      and r.lng between p_lng - 0.065 / greatest(cos(radians(p_lat)), 0.2) and p_lng + 0.065 / greatest(cos(radians(p_lat)), 0.2)
    order by dist
    limit least(greatest(p_max, 1), 30)
  ) t;
$$;

/**
 * Whether a name says which restaurant it is. "The Old Soul" does; "Pizzeria" or "Cafe" could be
 * anyone. Works on the letters-only key the server files names under.
 */
create or replace function distinct_name(p_key text) returns boolean
language sql immutable as $$
  select length(p_key) >= 7 and p_key not in (
    'restaurant', 'ristorante', 'pizzeria', 'trattoria', 'osteria', 'brasserie', 'bistrot', 'eetcafe', 'grandcafe',
    'lunchroom', 'cafetaria', 'snackbar', 'steakhouse', 'sushibar', 'coffeeshop', 'coffeebar', 'thecafe', 'hetcafe',
    'thekitchen', 'dekeuken', 'cantina', 'taverna', 'tapasbar', 'winebar', 'wijnbar', 'foodcourt', 'canteen', 'kantine',
    'beachclub', 'strandtent', 'pannenkoekenhuis', 'theehuis', 'teahouse', 'bakkerij', 'thebakery', 'burgerbar', 'noodlebar');
$$;

/**
 * For places on the map: whose menu to use. A place's own menu comes first. Otherwise a menu read
 * at another branch with the same name (one name starts with the other, and the name is distinct
 * enough), within about 60 km: "borrowed", so the app can say it was scanned somewhere else.
 * p_places is [{"id": Apple's place id, "key": letters-only name, "lat", "lng"}].
 */
create or replace function menus_for(p_places jsonb) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'restaurant', coalesce(own.id, other.id), 'borrowed', own.id is null)), '[]'::jsonb)
  from jsonb_to_recordset(p_places) as p(id text, key text, lat double precision, lng double precision)
  left join lateral (
    select r.id from restaurants r
      where r.place_id = p.id and exists (select 1 from menus m where m.restaurant_id = r.id) limit 1
  ) own on true
  left join lateral (
    select r.id from restaurants r
      where own.id is null and distinct_name(p.key) and distinct_name(r.name_key)
        and (r.name_key = p.key or left(p.key, length(r.name_key)) = r.name_key or left(r.name_key, length(p.key)) = p.key)
        and (r.lat is null or (abs(r.lat - p.lat) < 0.55 and abs(r.lng - p.lng) < 0.9))
        and exists (select 1 from menus m where m.restaurant_id = r.id)
      order by not exists (select 1 from menus m where m.restaurant_id = r.id and m.source <> 'web'),
               power(r.lat - p.lat, 2) + power(r.lng - p.lng, 2) nulls last
      limit 1
  ) other on true
  where coalesce(own.id, other.id) is not null;
$$;

/** One restaurant's menu, as the app wants it. Null when there is none. */
create or replace function menu_of(p_restaurant uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', r.id, 'place', r.name, 'address', coalesce(r.address, ''), 'lat', r.lat, 'lng', r.lng,
           'source', m.source, 'sharing', coalesce(m.sharing, false), 'readAt', m.scanned_at, 'dishes', m.dishes)
  from restaurants r
  join lateral (
    select source, sharing, scanned_at, dishes from menus where restaurant_id = r.id order by (source = 'web'), scanned_at desc limit 1
  ) m on true
  where r.id = p_restaurant;
$$;

/**
 * save_menu, as in 0007, with one change: a restaurant that only has a menu found online still
 * counts as a first scan for the first person who really scans it ("you lit this first").
 */
create or replace function save_menu(p_name text, p_key text, p_dishes jsonb, p_source text, p_sharing boolean, p_place jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rid uuid; mid uuid; is_new boolean := false;
begin
  if place_ok(p_place) then
    select id into rid from restaurants where place_id = p_place->>'id';
    if rid is null and p_key <> '' then
      update restaurants set place_id = p_place->>'id', address = left(p_place->>'address', 200), lat = (p_place->>'lat')::float, lng = (p_place->>'lng')::float
        where id = (select id from restaurants where name_key = p_key and place_id is null order by created_at limit 1)
        returning id into rid;
    end if;
    if rid is null then
      insert into restaurants (name, name_key, place_id, address, lat, lng)
        values (p_name, nullif(p_key, ''), p_place->>'id', left(p_place->>'address', 200), (p_place->>'lat')::float, (p_place->>'lng')::float)
        returning id into rid;
      is_new := true;
    end if;
  else
    if p_key = '' then raise exception 'no name'; end if;
    select id into rid from restaurants where name_key = p_key order by (place_id is null) desc, created_at limit 1;
    if rid is null then
      insert into restaurants (name, name_key) values (p_name, p_key) returning id into rid;
      is_new := true;
    end if;
  end if;
  if not is_new and p_source <> 'web' then
    is_new := exists (select 1 from menus where restaurant_id = rid)
      and not exists (select 1 from menus where restaurant_id = rid and source <> 'web');
  end if;
  insert into menus (restaurant_id, source, dishes, sharing) values (rid, p_source, p_dishes, p_sharing) returning id into mid;
  return jsonb_build_object('id', rid, 'menu_id', mid, 'first_scan', is_new);
end $$;

-- Only the server (service role) calls these.
revoke all on function claim_area, finish_area, have_menus, menus_near, menus_for, menu_of, save_menu from public, anon, authenticated;
