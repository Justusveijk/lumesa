-- Notifications. Run after 0007. Safe to run more than once.
-- Each phone that allowed notifications gets a push token; it's kept with the account so the
-- server can tell the people at a table when something happens there.

create table if not exists push_tokens (
  token text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user on push_tokens (user_id);
alter table push_tokens enable row level security;
-- No policies: the app goes through the functions below; the server reads with its own key.

-- This phone, for this account. A phone that changes account moves with it.
create or replace function save_push_token(p_token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_token is null or length(p_token) < 10 or length(p_token) > 300 then raise exception 'bad token'; end if;
  insert into push_tokens (token, user_id) values (p_token, auth.uid())
    on conflict (token) do update set user_id = auth.uid(), updated_at = now();
end $$;

-- Logging out, or switching notifications off.
create or replace function remove_push_token(p_token text) returns void
language sql security definer set search_path = public as $$
  delete from push_tokens where token = p_token and user_id = auth.uid();
$$;

revoke all on function save_push_token, remove_push_token from public, anon;
grant execute on function save_push_token, remove_push_token to authenticated;
