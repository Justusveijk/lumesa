-- To try from TikTok and Reels (functions/find-place). Not run yet. Safe to run more than once.
insert into features (key, state, note) values
  ('toTryVideo', 'off', 'Share a TikTok or Reel to Lumesa and it finds the place for To try')
on conflict (key) do nothing;
