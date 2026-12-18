-- Lumesa+ payments: where each RevenueCat customer stands, the log of what RevenueCat reported,
-- and real payers in morning_numbers().
--
-- NOT APPLIED. Run it in the Supabase SQL editor only when you connect RevenueCat (docs/payments-checklist.md).
-- It changes nothing the app reads today and does not touch the paywall switch.
-- Filled only by the `revenuecat` function, which runs with the service role.

-- 1. Where each customer stands now. app_user_id is RevenueCat's id: the Supabase user id once signed in.
create table if not exists subscriptions (
  app_user_id   text primary key,
  user_id       uuid references auth.users (id) on delete cascade,
  active        boolean not null default false,
  will_renew    boolean not null default false,
  product_id    text,
  period_type   text,                                   -- TRIAL, INTRO, NORMAL, PROMOTIONAL, PREPAID
  store         text,
  environment   text not null default 'SANDBOX' check (environment in ('SANDBOX', 'PRODUCTION')),
  started_at    timestamptz,
  expires_at    timestamptz,
  billing_issue boolean not null default false,
  last_event_at timestamptz not null,
  updated_at    timestamptz not null default now()
);
create index if not exists subscriptions_user on subscriptions (user_id);
alter table subscriptions enable row level security;
-- A signed-in person may read their own row (for a later "you're on Lumesa+" check). Nobody writes from the app.
drop policy if exists "own subscription" on subscriptions;
create policy "own subscription" on subscriptions for select to authenticated using (user_id = auth.uid());

-- 2. What RevenueCat reported, one line per event and customer it touched. RevenueCat retries with the
--    same event id, so (event_id, app_user_id) keeps each one once. Only the fields Lumesa needs are kept.
create table if not exists purchase_events (
  event_id     text not null,
  app_user_id  text not null,
  user_id      uuid references auth.users (id) on delete set null,
  type         text not null,
  product_id   text,
  period_type  text,
  environment  text not null,
  active       boolean,                                -- the customer's Lumesa+ state after this event; null = no change
  expires_at   timestamptz,
  event_at     timestamptz not null,
  received_at  timestamptz not null default now(),
  primary key (event_id, app_user_id)
);
create index if not exists purchase_events_customer on purchase_events (app_user_id, event_at desc);
alter table purchase_events enable row level security;   -- no policies: only the server reads and writes

-- 3. Called by the revenuecat function with the raw event and the rows lib.ts worked out.
--    Returns false when the event was already recorded. A row only changes if this event is newer
--    than the one it shows, so late retries can't undo a renewal.
create or replace function record_purchase_event(p_event jsonb, p_rows jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  ev_id text := p_event->>'id';
  ev_at timestamptz := coalesce(to_timestamp((p_event->>'event_timestamp_ms')::bigint / 1000.0), now());
  env text := case when p_event->>'environment' = 'PRODUCTION' then 'PRODUCTION' else 'SANDBOX' end;
  fresh boolean := false;
  uid uuid;
begin
  if ev_id is null then return false; end if;

  if jsonb_array_length(coalesce(p_rows, '[]'::jsonb)) = 0 then
    insert into purchase_events (event_id, app_user_id, user_id, type, product_id, period_type, environment, active, expires_at, event_at)
    values (ev_id, coalesce(p_event->>'app_user_id', p_event->>'original_app_user_id', '?'), null, p_event->>'type',
            p_event->>'product_id', p_event->>'period_type', env, null,
            to_timestamp(nullif(p_event->>'expiration_at_ms', '')::bigint / 1000.0), ev_at)
    on conflict do nothing;
    return found;
  end if;

  for r in select * from jsonb_array_elements(p_rows) loop
    -- Only link accounts that exist (a deleted account's purchases still arrive and must not fail).
    select id into uid from auth.users where id = nullif(r->>'user_id', '')::uuid;
    insert into purchase_events (event_id, app_user_id, user_id, type, product_id, period_type, environment, active, expires_at, event_at)
    values (ev_id, r->>'app_user_id', uid, p_event->>'type', r->>'product_id', r->>'period_type',
            r->>'environment', (r->>'active')::boolean, (r->>'expires_at')::timestamptz, ev_at)
    on conflict do nothing;
    if not found then continue; end if;
    fresh := true;

    insert into subscriptions as s (app_user_id, user_id, active, will_renew, product_id, period_type, store, environment,
                                    started_at, expires_at, billing_issue, last_event_at, updated_at)
    values (r->>'app_user_id', uid, (r->>'active')::boolean, (r->>'will_renew')::boolean,
            r->>'product_id', r->>'period_type', r->>'store', r->>'environment',
            (r->>'started_at')::timestamptz, (r->>'expires_at')::timestamptz, (r->>'billing_issue')::boolean,
            ev_at, now())
    on conflict (app_user_id) do update set
      user_id = coalesce(excluded.user_id, s.user_id),
      active = excluded.active,
      will_renew = excluded.will_renew,
      product_id = coalesce(excluded.product_id, s.product_id),
      period_type = coalesce(excluded.period_type, s.period_type),
      store = coalesce(excluded.store, s.store),
      environment = excluded.environment,
      started_at = coalesce(excluded.started_at, s.started_at),
      expires_at = coalesce(excluded.expires_at, s.expires_at),
      billing_issue = excluded.billing_issue,
      last_event_at = excluded.last_event_at,
      updated_at = now()
    where excluded.last_event_at >= s.last_event_at;
  end loop;
  return fresh;
end $$;
revoke all on function record_purchase_event(jsonb, jsonb) from public, anon, authenticated;

-- 4. morning_numbers() with real payers. Same columns as 0012, so the morning briefing keeps working.
--    payers = people paying for Lumesa+ at the end of that Amsterdam day: production only (no sandbox
--    testers), past the free trial, not expired. Worked out from the event log, so past days stay right.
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
    (select count(*) from (
       select distinct on (pe.app_user_id) pe.active, pe.period_type, pe.expires_at
       from purchase_events pe
       where pe.environment = 'PRODUCTION' and pe.active is not null
         and pe.event_at < ((d.day + 1)::timestamp at time zone 'Europe/Amsterdam')
       order by pe.app_user_id, pe.event_at desc
     ) last
     where last.active and coalesce(last.period_type, '') <> 'TRIAL'
       and (last.expires_at is null or last.expires_at > ((d.day + 1)::timestamp at time zone 'Europe/Amsterdam')))::int,
    (select count(*) from invite_joins where (joined_at at time zone 'Europe/Amsterdam')::date = d.day)::int,
    (select round(100.0 * count(*) filter (where came_back) / nullif(count(*), 0), 1) from cohort)
  from days d order by d.day desc;
$$;
revoke all on function morning_numbers(int) from public, anon, authenticated;
