-- Menus belong to real places. Run after 0006. Safe to run more than once.
--
-- Until now a restaurant was matched by the name on its menu, so two places with the same name
-- were one restaurant. Now a restaurant can carry its place from Apple Maps (id, address, spot),
-- and a menu is saved under that exact place whenever the app knows it.

alter table restaurants add column if not exists place_id text;      -- Apple Maps place id
alter table restaurants add column if not exists address text;
create unique index if not exists restaurants_place_id on restaurants (place_id) where place_id is not null;

-- place: {"id","name","address","lat","lng"} or null.
create or replace function place_ok(place jsonb) returns boolean
language sql immutable as $$
  select place is not null
    and jsonb_typeof(place->'id') = 'string' and length(place->>'id') between 3 and 200
    and jsonb_typeof(place->'lat') = 'number' and (place->>'lat')::float between -90 and 90
    and jsonb_typeof(place->'lng') = 'number' and (place->>'lng')::float between -180 and 180;
$$;

/**
 * Saves a menu that was just read, under its restaurant. Returns {id, menu_id, first_scan}.
 * With a place: that place's restaurant (made if new; a name-only restaurant with the same name
 * is taken over, so earlier scans come along). Without: the restaurant with that name, as before,
 * preferring one that has no place yet.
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
  insert into menus (restaurant_id, source, dishes, sharing) values (rid, p_source, p_dishes, p_sharing) returning id into mid;
  return jsonb_build_object('id', rid, 'menu_id', mid, 'first_scan', is_new);
end $$;

/**
 * Ties a menu that was just scanned (within the hour) to a real place, once the app has found
 * which place it is. Moves the menu to that place's restaurant when needed. Returns the restaurant id.
 */
create or replace function link_menu(p_menu uuid, p_place jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare r restaurants; target uuid;
begin
  if not place_ok(p_place) then raise exception 'bad place'; end if;
  select res.* into r from menus m join restaurants res on res.id = m.restaurant_id
    where m.id = p_menu and m.scanned_at > now() - interval '1 hour';
  if r.id is null then raise exception 'no such menu'; end if;
  if r.place_id = p_place->>'id' then return r.id; end if;

  select id into target from restaurants where place_id = p_place->>'id';
  if target is null and r.place_id is null then
    -- This restaurant had only a name: now it has its place.
    update restaurants set place_id = p_place->>'id', address = left(p_place->>'address', 200), lat = (p_place->>'lat')::float, lng = (p_place->>'lng')::float where id = r.id;
    return r.id;
  end if;
  if target is null then
    -- Same name, different place: its own restaurant.
    insert into restaurants (name, name_key, place_id, address, lat, lng)
      values (r.name, r.name_key, p_place->>'id', left(p_place->>'address', 200), (p_place->>'lat')::float, (p_place->>'lng')::float)
      returning id into target;
  end if;
  update menus set restaurant_id = target where id = p_menu;
  -- A name-only restaurant left with nothing is cleared away.
  delete from restaurants res where res.id = r.id and res.place_id is null and not exists (select 1 from menus m where m.restaurant_id = res.id);
  return target;
end $$;

-- Only the server (service role) calls these.
revoke all on function save_menu, link_menu from public, anon, authenticated;
