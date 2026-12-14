-- Fast reading as a Lumesa+ perk (functions/read-menu). Safe to run more than once; changes no switch.
--   fastRead 'off'  = every menu is read in one question (complete with READER_THINKING=off, 40-65 s on a long menu)
--   fastRead 'beta' = Lumesa+ only: phones that send plus get every page read at the same time (about 10 s)
--   fastRead 'on'   = everyone reads fast
update features set note = 'Read the pages of a long menu at the same time. beta = Lumesa+ and testers only, on = everyone'
where key = 'fastRead';
