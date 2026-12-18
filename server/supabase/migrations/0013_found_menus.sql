-- Menus found online (functions/nearby): which meal they are for, so the app can say "lunch menu".
-- Run after 0012. Safe to run more than once.

alter table menus add column if not exists meal text check (meal in ('dinner', 'lunch', 'breakfast', 'all-day', 'unknown'));

-- Same as 0011, plus `meal`.
create or replace function menus_near(p_lat double precision, p_lng double precision, p_max int default 12) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(t.x order by t.dist), '[]'::jsonb) from (
    select jsonb_build_object('id', r.id, 'name', r.name, 'address', coalesce(r.address, ''), 'lat', r.lat, 'lng', r.lng,
             'source', m.source, 'meal', m.meal, 'readAt', m.scanned_at) as x,
           power(r.lat - p_lat, 2) + power((r.lng - p_lng) * cos(radians(p_lat)), 2) as dist
    from restaurants r
    cross join lateral (
      select source, meal, scanned_at from menus where restaurant_id = r.id order by (source = 'web'), scanned_at desc limit 1
    ) m
    where r.lat between p_lat - 0.065 and p_lat + 0.065
      and r.lng between p_lng - 0.065 / greatest(cos(radians(p_lat)), 0.2) and p_lng + 0.065 / greatest(cos(radians(p_lat)), 0.2)
    order by dist
    limit least(greatest(p_max, 1), 30)
  ) t;
$$;

create or replace function menu_of(p_restaurant uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', r.id, 'place', r.name, 'address', coalesce(r.address, ''), 'lat', r.lat, 'lng', r.lng,
           'source', m.source, 'meal', m.meal, 'sharing', coalesce(m.sharing, false), 'readAt', m.scanned_at, 'dishes', m.dishes)
  from restaurants r
  join lateral (
    select source, meal, sharing, scanned_at, dishes from menus where restaurant_id = r.id order by (source = 'web'), scanned_at desc limit 1
  ) m on true
  where r.id = p_restaurant;
$$;

revoke all on function menus_near, menu_of from public, anon, authenticated;

-- The two menus from the first test (13 December): Van Dam's was its lunch menu.
update menus set meal = 'lunch' where source = 'web' and meal is null and source_url like '%opentable.com/r/brasserie-van-dam%';
update menus set meal = 'dinner' where source = 'web' and meal is null and source_url like '%vroeg.nl/restaurant/menukaart/diner%';
