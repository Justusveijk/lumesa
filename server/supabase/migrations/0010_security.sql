-- Security hardening (8 December 2026). Paste into the Supabase SQL editor and run. Safe to run more than once.

-- 1. A counter the server functions use to slow down anyone who hammers them
--    (the menu reader costs money per call, and the app's key can be copied out of the app).
create table if not exists rate_hits (
  key text not null,
  slot timestamptz not null,
  n int not null default 0,
  primary key (key, slot)
);
alter table rate_hits enable row level security;
-- No policies: only the function below touches it, and only the server may call that.

create or replace function rate_hit(p_key text, p_seconds int) returns int
language plpgsql security definer set search_path = public as $$
declare
  s timestamptz := to_timestamp(floor(extract(epoch from now()) / p_seconds) * p_seconds);
  c int;
begin
  insert into rate_hits (key, slot, n) values (p_key, s, 1)
    on conflict (key, slot) do update set n = rate_hits.n + 1
    returning n into c;
  -- Now and then, sweep out old counters.
  if random() < 0.01 then delete from rate_hits where slot < now() - interval '2 days'; end if;
  return c;
end $$;
revoke all on function rate_hit from public, anon, authenticated;

-- 2. The statistics views were readable by anyone holding the app's public key
--    (views skip row level security unless told otherwise). They are for the dashboard only.
revoke all on stats_daily from anon, authenticated;
revoke all on stats_places from anon, authenticated;
alter view stats_daily set (security_invoker = true);
alter view stats_places set (security_invoker = true);
alter view visits_shareable set (security_invoker = true);

-- 3. People may edit their own profile, but not mark themselves as a verified student.
create or replace function keep_student_flag() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    new.student_verified_at := case when tg_op = 'UPDATE' then old.student_verified_at else null end;
  end if;
  return new;
end $$;
drop trigger if exists profiles_student_flag on profiles;
create trigger profiles_student_flag before insert or update on profiles
  for each row execute function keep_student_flag();

-- 4. Two helper functions were callable by anyone; nothing outside the database needs them.
revoke all on function new_crew_code() from public, anon, authenticated;
