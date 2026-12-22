-- Lock two internal functions (22 December 2026). Already applied to the live database on that date.
-- Safe to run more than once. (0016 is taken by the parked Friends were here branch.)

-- Both could be called through the public API, signed in or not. Nothing in the app or the server functions does.

-- is_member: only called by the crew functions, which run as the database owner and so still reach it.
revoke execute on function public.is_member(uuid) from public, anon, authenticated;

-- rls_auto_enable: turns on row level security for every new table, through an event trigger.
-- The trigger keeps firing without this grant. It was made by Supabase, not by these migrations,
-- so a fresh database may not have it.
do $$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
