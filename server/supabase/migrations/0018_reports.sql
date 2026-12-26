-- Reporting a table, or a person at it (26 December 2026). NOT applied to the live database yet.
-- Paste into the Supabase SQL editor and run. Safe to run more than once.
-- (0016 is taken by the parked Friends were here branch.)
--
-- Google Play and the App Store both ask for this in apps where people see what others write.
-- Nobody at the table can see that a report was made. Read them in the dashboard:
--   select * from reports where handled_at is null order by created_at;

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  -- Deleting an account also deletes the reports that person made, and the ones about them.
  reporter_id uuid not null references auth.users (id) on delete cascade,
  person_id uuid references auth.users (id) on delete cascade,      -- null: the report is about the table itself
  crew_id uuid references crews (id) on delete set null,            -- stays useful when the table is cleared
  reason text not null check (reason in ('offensive', 'bothering', 'spam', 'other')),
  details text check (char_length(details) <= 500),
  seen jsonb not null,                                              -- what it said at that moment: names can be changed afterwards
  created_at timestamptz not null default now(),
  handled_at timestamptz                                            -- set by hand once it's dealt with
);
create index if not exists reports_reporter on reports (reporter_id, created_at);
create index if not exists reports_person on reports (person_id);
create index if not exists reports_crew on reports (crew_id);
alter table reports enable row level security;
-- No policies: people can only add one, through the function below, and never read them.

create or replace function report_crew(c uuid, person uuid, why text, note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not is_member(c) then raise exception 'not at this table'; end if;
  if person is not null and (person = auth.uid() or not exists (select 1 from crew_members where crew_id = c and user_id = person)) then
    raise exception 'no such person';
  end if;
  if (select count(*) from reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'too many reports';
  end if;
  insert into reports (reporter_id, person_id, crew_id, reason, details, seen)
  values (auth.uid(), person, c, why, nullif(left(trim(note), 500), ''), jsonb_build_object(
    'table', (select name from crews where id = c),
    'places', (select coalesce(jsonb_agg(name order by created_at), '[]') from crew_places where crew_id = c and (person is null or added_by = person)),
    'person', (select jsonb_build_object('name', name, 'handle', handle) from profiles where user_id = person)
  ));
end $$;

revoke all on function report_crew from public, anon;
grant execute on function report_crew to authenticated;
