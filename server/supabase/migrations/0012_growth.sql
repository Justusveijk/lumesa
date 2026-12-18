-- Growth: fast reading switch, personal invite links, and the morning numbers.
-- Run after 0011. Safe to run more than once. Nothing here changes what anyone sees until a
-- switch is set: `fastRead` and `invite` both start 'off'.

-- 1. Fast reading of long menus (functions/read-menu): pages read at the same time.
--    'on' = every menu with more than one photo or page is read in parts. Anything else = the old way.
insert into features (key, state, note) values
  ('fastRead', 'off', 'Read the pages of a long menu at the same time (server only, no app build needed)')
on conflict (key) do nothing;

-- The invite switch already exists (0002). Its note is updated to what it now does.
update features set note = 'Personal invite link. Each friend who joins banks a free week of Lumesa+ for the inviter'
where key = 'invite';

-- PDF menus are saved as 'pdf' (functions/read-menu). The live database already allows it; a fresh
-- setup from 0001 didn't, so every PDF menu there was read but never kept.
alter table menus drop constraint if exists menus_source_check;
alter table menus add constraint menus_source_check check (source in ('scan', 'pdf', 'web', 'owner'));

-- 2. Personal invite links.
--    Everyone with an account gets one code. A friend who opens the link (or types the code) and
--    makes an account within 14 days counts once, for one person only. Each join banks one free
--    week; `paid_at` is set when that week is handed out (once the paywall is on).
create table if not exists invite_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists invite_joins (
  invitee uuid primary key references auth.users (id) on delete cascade,   -- one inviter per person, ever
  inviter uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  paid_at timestamptz                                                       -- the free week was given
);
create index if not exists invite_joins_inviter on invite_joins (inviter);

alter table invite_codes enable row level security;
alter table invite_joins enable row level security;   -- no policies: only the functions below touch them

/** Your own code (made on first ask), how many friends joined, and how many free weeks wait for you. */
create or replace function my_invite() returns json
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c text; joined int; banked int;
begin
  if me is null then raise exception 'not signed in'; end if;
  select code into c from invite_codes where user_id = me;
  while c is null loop
    -- Six characters without look-alikes (no 0/O, 1/I/L).
    c := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
          from generate_series(1, 6));
    begin
      insert into invite_codes (user_id, code) values (me, c);
    exception when unique_violation then
      select code into c from invite_codes where user_id = me;   -- made at the same moment, or the code was taken: try again
    end;
  end loop;
  select count(*), count(*) filter (where paid_at is null) into joined, banked from invite_joins where inviter = me;
  return json_build_object('code', c, 'joined', joined, 'banked', banked);
end $$;

/**
 * Counts the signed-in person as invited by the owner of `p_code`.
 * Returns 'ok', or why not: 'unknown' code, 'self', 'already' counted, or 'too-late'
 * (the account is older than 14 days, so existing users can't trade codes for free weeks).
 */
create or replace function claim_invite(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); owner uuid; made timestamptz;
begin
  if me is null then raise exception 'not signed in'; end if;
  select user_id into owner from invite_codes where code = upper(trim(p_code));
  if owner is null then return 'unknown'; end if;
  if owner = me then return 'self'; end if;
  if exists (select 1 from invite_joins where invitee = me) then return 'already'; end if;
  select created_at into made from auth.users where id = me;
  if made < now() - interval '14 days' then return 'too-late'; end if;
  insert into invite_joins (invitee, inviter) values (me, owner) on conflict do nothing;
  return 'ok';
end $$;

revoke all on function my_invite() from public, anon;
revoke all on function claim_invite(text) from public, anon;
grant execute on function my_invite() to authenticated;
grant execute on function claim_invite(text) to authenticated;

-- 3. Counting use, guests included, without knowing who anyone is.
--    The app makes a random id once per install and sends it with each pick (functions/count).
--    It is not tied to an account, a name or the phone itself.
create table if not exists use_events (
  id bigint generated always as identity primary key,
  install text not null,
  kind text not null check (kind in ('open', 'pick')),
  at timestamptz not null default now()
);
create index if not exists use_events_install on use_events (install, kind, at);
create index if not exists use_events_at on use_events (at);
alter table use_events enable row level security;   -- no policies: only the server writes and reads

-- 4. The morning numbers, one row per Amsterdam day (newest first). Read with the service role only.
--    new_installs  installs seen for the first time that day
--    first_picks   installs that got their very first pick that day
--    second_picks  installs that came back for a pick on a later day than their first, counted on the day they came back
--    payers        Lumesa+ subscribers (stays 0 until the paywall is on)
--    invites       friends who joined through an invite that day
--    back_30d      of the installs whose first pick was 30 to 60 days ago, the share that picked again within 30 days (proof 1)
create or replace function morning_numbers(p_days int default 14)
returns table (day date, new_installs int, first_picks int, second_picks int, accounts int, payers int, invites int, back_30d numeric)
language sql security definer set search_path = public as $$
  with days as (
    select generate_series((now() at time zone 'Europe/Amsterdam')::date - (p_days - 1), (now() at time zone 'Europe/Amsterdam')::date, interval '1 day')::date as day
  ),
  firsts as (
    select install, min(at) as first_seen, min(at) filter (where kind = 'pick') as first_pick
    from use_events group by install
  ),
  comebacks as (
    -- the first pick on a later day than the first pick
    select e.install, min(e.at) as back_at
    from use_events e join firsts f using (install)
    where e.kind = 'pick' and f.first_pick is not null and (e.at at time zone 'Europe/Amsterdam')::date > (f.first_pick at time zone 'Europe/Amsterdam')::date
    group by e.install
  ),
  cohort as (
    select f.install, (c.back_at is not null and c.back_at < f.first_pick + interval '30 days') as came_back
    from firsts f left join comebacks c using (install)
    where f.first_pick >= now() - interval '60 days' and f.first_pick < now() - interval '30 days'
  )
  select d.day,
    (select count(*) from firsts where (first_seen at time zone 'Europe/Amsterdam')::date = d.day)::int,
    (select count(*) from firsts where (first_pick at time zone 'Europe/Amsterdam')::date = d.day)::int,
    (select count(*) from comebacks where (back_at at time zone 'Europe/Amsterdam')::date = d.day)::int,
    (select count(*) from auth.users where (created_at at time zone 'Europe/Amsterdam')::date = d.day)::int,
    0,
    (select count(*) from invite_joins where (joined_at at time zone 'Europe/Amsterdam')::date = d.day)::int,
    (select round(100.0 * count(*) filter (where came_back) / nullif(count(*), 0), 1) from cohort)
  from days d order by d.day desc;
$$;
revoke all on function morning_numbers(int) from public, anon, authenticated;
