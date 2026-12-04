-- Friends: tables you name for the people you eat with, and a vote on where to go.
-- Paste into the Supabase SQL editor and run. Safe to run more than once.
--
-- In the app these are "tables". In the database they're "crews", because `tables` already
-- means one shared meal (see 0001).
--
-- The app never reads these tables directly. It calls the functions below, which check that
-- the caller sits at the table. That keeps names and votes inside the table.

create table if not exists crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  owner_id uuid not null references auth.users (id) on delete cascade,
  code text not null unique,             -- the invite code, six letters and digits
  created_at timestamptz not null default now()
);

create table if not exists crew_members (
  crew_id uuid not null references crews (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);
create index if not exists crew_members_user on crew_members (user_id);

-- Places someone at the table put up for a vote.
create table if not exists crew_places (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid not null references crews (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  added_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create unique index if not exists crew_places_name on crew_places (crew_id, lower(name));

-- One vote per person per place. Vote for as many places as you like.
create table if not exists crew_votes (
  place_id uuid not null references crew_places (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (place_id, user_id)
);

alter table crews enable row level security;
alter table crew_members enable row level security;
alter table crew_places enable row level security;
alter table crew_votes enable row level security;
-- No policies: only the functions below (security definer) touch these.

create or replace function is_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from crew_members where crew_id = c and user_id = auth.uid());
$$;

create or replace function new_crew_code() returns text
language plpgsql volatile set search_path = public as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no 0/O or 1/I
  made_code text;
begin
  loop
    made_code := '';
    for i in 1..6 loop
      made_code := made_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from crews where code = made_code);
  end loop;
  return made_code;
end $$;

-- Make a table and sit at it.
create or replace function create_crew(crew_name text) returns crews
language plpgsql security definer set search_path = public as $$
declare made crews;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if (select count(*) from crew_members where user_id = auth.uid()) >= 20 then raise exception 'too many tables'; end if;
  insert into crews (name, owner_id, code) values (trim(crew_name), auth.uid(), new_crew_code()) returning * into made;
  insert into crew_members (crew_id, user_id) values (made.id, auth.uid());
  return made;
end $$;

-- Take a seat with an invite code. Tables hold up to 12.
create or replace function join_crew(invite text) returns crews
language plpgsql security definer set search_path = public as $$
declare hit crews;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into hit from crews where code = upper(trim(invite));
  if hit.id is null then raise exception 'no such table'; end if;
  if (select count(*) from crew_members where crew_id = hit.id) >= 12 then raise exception 'table full'; end if;
  insert into crew_members (crew_id, user_id) values (hit.id, auth.uid()) on conflict do nothing;
  return hit;
end $$;

create or replace function leave_crew(c uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from crew_members where crew_id = c and user_id = auth.uid();
  -- The last one out clears the table.
  delete from crews where id = c and not exists (select 1 from crew_members where crew_id = c);
end $$;

create or replace function rename_crew(c uuid, crew_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_member(c) then raise exception 'not at this table'; end if;
  update crews set name = trim(crew_name) where id = c;
end $$;

-- Every table you sit at, with who's there.
create or replace function my_crews() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'name', c.name, 'code', c.code, 'owner', c.owner_id = auth.uid(),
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
      from crew_places cp where cp.crew_id = c.id)
  ) order by c.created_at), '[]')
  from crews c join crew_members me on me.crew_id = c.id and me.user_id = auth.uid();
$$;

-- Put a place up for a vote (and vote for it).
create or replace function suggest_place(c uuid, place text) returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if not is_member(c) then raise exception 'not at this table'; end if;
  insert into crew_places (crew_id, name, added_by) values (c, trim(place), auth.uid())
    on conflict (crew_id, lower(name)) do nothing returning id into pid;
  if pid is null then select id into pid from crew_places where crew_id = c and lower(name) = lower(trim(place)); end if;
  insert into crew_votes (place_id, user_id) values (pid, auth.uid()) on conflict do nothing;
end $$;

create or replace function toggle_vote(p uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  select crew_id into c from crew_places where id = p;
  if c is null or not is_member(c) then raise exception 'not at this table'; end if;
  if exists (select 1 from crew_votes where place_id = p and user_id = auth.uid()) then
    delete from crew_votes where place_id = p and user_id = auth.uid();
  else
    insert into crew_votes (place_id, user_id) values (p, auth.uid());
  end if;
end $$;

create or replace function remove_place(p uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  select crew_id into c from crew_places where id = p;
  if c is null or not is_member(c) then raise exception 'not at this table'; end if;
  delete from crew_places where id = p;
end $$;

revoke all on function create_crew, join_crew, leave_crew, rename_crew, my_crews, suggest_place, toggle_vote, remove_place from public, anon;
grant execute on function create_crew, join_crew, leave_crew, rename_crew, my_crews, suggest_place, toggle_vote, remove_place to authenticated;

-- Deleting an account already removes auth.users, which cascades through all of the above.

-- Beta testing: Friends and the rest switched to beta, and the "lamp" code works on the real server.
update features set state = 'beta' where key in ('map', 'toTry', 'whereWhat', 'palate', 'wrapped', 'friends') and state = 'off';
insert into beta_codes (code, note) values ('lamp', 'TestFlight') on conflict (code) do nothing;
