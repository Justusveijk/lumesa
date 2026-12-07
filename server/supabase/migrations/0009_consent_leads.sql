-- Privacy choice for restaurant statistics, and restaurants that sign up on the website.
-- Run after 0008. Safe to run more than once.

-- Each person can switch off being counted in the anonymous statistics restaurants may see.
alter table profiles add column if not exists share_stats boolean not null default true;

-- Everything shown to a restaurant must be built on this view, never on `visits` directly:
-- it leaves out anyone who switched the statistics off. Statistics are only ever shown as
-- combined numbers, and only when at least 10 people are behind them (see the privacy policy).
create or replace view visits_shareable as
  select v.* from visits v
  left join profiles p on p.user_id = v.user_id
  where coalesce(p.share_stats, true);
revoke all on visits_shareable from anon, authenticated;

-- Restaurants that left their details on numinalabs.app/lumesa.
create table if not exists restaurant_leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  email text not null,
  menu_url text,                 -- a link they pasted
  menu_path text,                -- or the PDF they uploaded, in the private "restaurant-menus" storage bucket
  created_at timestamptz not null default now()
);
alter table restaurant_leads enable row level security;
-- No policies: only the server writes here; you read it in the Supabase dashboard.
