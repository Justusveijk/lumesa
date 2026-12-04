-- Apple refresh tokens, kept only so deleting an account can revoke Lumesa's access to the Apple ID.
-- Only the server reads or writes this table (row-level security on, no policies).
create table if not exists apple_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token text not null,
  created_at timestamptz not null default now()
);
alter table apple_tokens enable row level security;
