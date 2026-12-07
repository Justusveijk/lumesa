-- Friends, part two: chairs, and a vote on when. Run after 0005. Safe to run more than once.

-- How many chairs stand at the table (2 to 12). A new table starts with 4.
alter table crews add column if not exists seats int not null default 4 check (seats between 2 and 12);
-- Tables made before this keep room for everyone already there, plus one open seat.
update crews c set seats = least(12, greatest(c.seats, (select count(*) from crew_members m where m.crew_id = c.id) + 1));

-- Days someone at the table put up, and who can make it.
create table if not exists crew_days (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid not null references crews (id) on delete cascade,
  day date not null,
  part text not null default 'evening' check (part in ('lunch', 'evening')),
  added_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (crew_id, day, part)
);
create table if not exists crew_day_votes (
  day_id uuid not null references crew_days (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (day_id, user_id)
);
alter table crew_days enable row level security;
alter table crew_day_votes enable row level security;

-- Six tables each: that's what fits on the floor.
create or replace function create_crew(crew_name text) returns crews
language plpgsql security definer set search_path = public as $$
declare made crews;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if (select count(*) from crew_members where user_id = auth.uid()) >= 6 then raise exception 'too many tables'; end if;
  insert into crews (name, owner_id, code) values (trim(crew_name), auth.uid(), new_crew_code()) returning * into made;
  insert into crew_members (crew_id, user_id) values (made.id, auth.uid());
  return made;
end $$;

-- Sitting down: when the last chair is taken, one more is pulled up (to 12), so there's always an open seat.
create or replace function join_crew(invite text) returns crews
language plpgsql security definer set search_path = public as $$
declare hit crews; n int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into hit from crews where code = upper(trim(invite));
  if hit.id is null then raise exception 'no such table'; end if;
  if not exists (select 1 from crew_members where crew_id = hit.id and user_id = auth.uid()) then
    if (select count(*) from crew_members where crew_id = hit.id) >= 12 then raise exception 'table full'; end if;
    insert into crew_members (crew_id, user_id) values (hit.id, auth.uid());
  end if;
  select count(*) into n from crew_members where crew_id = hit.id;
  update crews set seats = least(12, greatest(seats, n + 1)) where id = hit.id returning * into hit;
  return hit;
end $$;

-- Add or take away chairs. Never fewer than the people sitting.
create or replace function set_seats(c uuid, n int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_member(c) then raise exception 'not at this table'; end if;
  update crews set seats = least(12, greatest(2, n, (select count(*) from crew_members where crew_id = c)::int)) where id = c;
end $$;

-- Put a day up (and say you can make it). Not in the past, not more than a year out.
create or replace function suggest_day(c uuid, d date, p text) returns void
language plpgsql security definer set search_path = public as $$
declare did uuid;
begin
  if not is_member(c) then raise exception 'not at this table'; end if;
  if d < current_date - 1 or d > current_date + 366 then raise exception 'bad day'; end if;
  if (select count(*) from crew_days where crew_id = c) >= 20 then raise exception 'too many days'; end if;
  insert into crew_days (crew_id, day, part, added_by) values (c, d, p, auth.uid())
    on conflict (crew_id, day, part) do nothing returning id into did;
  if did is null then select id into did from crew_days where crew_id = c and day = d and part = p; end if;
  insert into crew_day_votes (day_id, user_id) values (did, auth.uid()) on conflict do nothing;
end $$;

create or replace function toggle_day(p uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  select crew_id into c from crew_days where id = p;
  if c is null or not is_member(c) then raise exception 'not at this table'; end if;
  if exists (select 1 from crew_day_votes where day_id = p and user_id = auth.uid()) then
    delete from crew_day_votes where day_id = p and user_id = auth.uid();
  else
    insert into crew_day_votes (day_id, user_id) values (p, auth.uid());
  end if;
end $$;

-- Every table you sit at: who's there, the chairs, the places and the days. Past days drop off.
create or replace function my_crews() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'name', c.name, 'code', c.code, 'owner', c.owner_id = auth.uid(), 'seats', c.seats,
    'members', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', m.user_id, 'me', m.user_id = auth.uid(),
        'name', p.name, 'handle', p.handle) order by m.joined_at), '[]')
      from crew_members m left join profiles p on p.user_id = m.user_id
      where m.crew_id = c.id),
    'places', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', cp.id, 'name', cp.name,
        'votes', (select count(*) from crew_votes v where v.place_id = cp.id),
        'mine', exists (select 1 from crew_votes v where v.place_id = cp.id and v.user_id = auth.uid())
      ) order by cp.created_at), '[]')
      from crew_places cp where cp.crew_id = c.id),
    'days', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', d.id, 'day', d.day, 'part', d.part,
        'votes', (select count(*) from crew_day_votes v where v.day_id = d.id),
        'mine', exists (select 1 from crew_day_votes v where v.day_id = d.id and v.user_id = auth.uid())
      ) order by d.day, d.part desc), '[]')
      from crew_days d where d.crew_id = c.id and d.day >= current_date)
  ) order by c.created_at), '[]')
  from crews c join crew_members me on me.crew_id = c.id and me.user_id = auth.uid();
$$;

revoke all on function set_seats, suggest_day, toggle_day from public, anon;
grant execute on function set_seats, suggest_day, toggle_day to authenticated;
