-- Demo seed: a live "Demo Bistro" so /r/demo-bistro works out of the box.
-- Fixed UUIDs keep pairings/allergen rows referentially simple and re-runnable.
-- The diner hard-filter only needs allergens that are PRESENT, so we seed those
-- (present=true) rather than all 14 per dish; the go-live gate that requires all
-- 14 confirmed applies to onboarding, not this pre-seeded demo.

-- A demo owner in auth.users to satisfy restaurants.owner_id (magic-link chefs use
-- their own accounts; this only backs the demo restaurant).
-- encrypted_password left null: this demo user signs in by magic link (no
-- password), so we avoid any pgcrypto dependency in the seed.
insert into auth.users (
  instance_id, id, aud, role, email,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) values (
  '00000000-0000-0000-0000-000000000000',
  'a0000000-0000-0000-0000-000000000001',
  'authenticated', 'authenticated', 'demo@mesa.local',
  now(), now(), now(),
  '{"provider":"email","providers":["email"]}', '{}', false
) on conflict (id) do nothing;

insert into restaurants (id, owner_id, name, slug, address, city, cuisine, tag_material, table_count, status, went_live_at, onboarding_step)
values (
  'b0000000-0000-0000-0000-000000000001',
  'a0000000-0000-0000-0000-000000000001',
  'Demo Bistro', 'demo-bistro', 'Prinsengracht 1', 'Amsterdam', 'European',
  'steel', 24, 'live', now(), 4
) on conflict (id) do nothing;

-- Dishes. flavour_tags controlled vocab: mood_fit, richness 1-3, spice 0-3,
-- portion, shareable, texture. diet_flags: booleans on a small vocab.
insert into dishes (id, restaurant_id, name, description, price, category, flavour_tags, diet_flags, parse_confidence, sort_order) values
('d0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000001',
  'Burrata & Heirloom Tomato','Creamy burrata, heirloom tomatoes, basil oil, toasted sourdough.',14.00,'starter',
  '{"mood_fit":"fresh","richness":2,"spice":0,"portion":"small","shareable":true,"texture":"creamy"}',
  '{"vegetarian":true}','high',1),
('d0000000-0000-0000-0000-000000000002','b0000000-0000-0000-0000-000000000001',
  'Crispy Squid','Lightly fried squid, lemon, smoked paprika aioli.',12.50,'starter',
  '{"mood_fit":"adventurous","richness":2,"spice":1,"portion":"small","shareable":true,"texture":"crispy"}',
  '{"pescatarian":true}','high',2),
('d0000000-0000-0000-0000-000000000003','b0000000-0000-0000-0000-000000000001',
  'Pan-Seared Sea Bass','Sea bass fillet, fennel puree, samphire, lemon beurre blanc.',28.50,'main',
  '{"mood_fit":"light","richness":2,"spice":0,"portion":"regular","shareable":false,"texture":"tender"}',
  '{"pescatarian":true}','high',3),
('d0000000-0000-0000-0000-000000000004','b0000000-0000-0000-0000-000000000001',
  'Slow-Braised Short Rib','Twelve-hour braised beef short rib, truffle mash, red wine jus.',32.00,'main',
  '{"mood_fit":"rich","richness":3,"spice":0,"portion":"large","shareable":false,"texture":"tender"}',
  '{}','high',4),
('d0000000-0000-0000-0000-000000000005','b0000000-0000-0000-0000-000000000001',
  'Wild Mushroom Risotto','Arborio rice, wild mushrooms, parmesan, truffle oil.',22.00,'main',
  '{"mood_fit":"comforting","richness":3,"spice":0,"portion":"regular","shareable":false,"texture":"creamy"}',
  '{"vegetarian":true}','high',5),
('d0000000-0000-0000-0000-000000000006','b0000000-0000-0000-0000-000000000001',
  'Miso-Glazed Aubergine','Roasted aubergine, white miso glaze, pickled ginger, shiso.',19.50,'main',
  '{"mood_fit":"adventurous","richness":2,"spice":1,"portion":"regular","shareable":false,"texture":"tender"}',
  '{"vegan":true,"vegetarian":true}','high',6),
('d0000000-0000-0000-0000-000000000007','b0000000-0000-0000-0000-000000000001',
  'Truffle Fries','Hand-cut fries, truffle oil, parmesan, chives.',7.50,'side',
  '{"mood_fit":"comforting","richness":2,"spice":0,"portion":"regular","shareable":true,"texture":"crispy"}',
  '{"vegetarian":true}','high',7),
('d0000000-0000-0000-0000-000000000008','b0000000-0000-0000-0000-000000000001',
  'Dark Chocolate Fondant','Warm chocolate fondant, vanilla ice cream, salted caramel.',13.00,'dessert',
  '{"mood_fit":"rich","richness":3,"spice":0,"portion":"small","shareable":false,"texture":"creamy"}',
  '{"vegetarian":true}','high',8),
('d0000000-0000-0000-0000-000000000009','b0000000-0000-0000-0000-000000000001',
  'Berry Panna Cotta','Vanilla panna cotta, seasonal berry compote, crushed amaretti.',11.00,'dessert',
  '{"mood_fit":"light","richness":2,"spice":0,"portion":"small","shareable":false,"texture":"creamy"}',
  '{"vegetarian":true}','high',9),
('d0000000-0000-0000-0000-00000000000a','b0000000-0000-0000-0000-000000000001',
  'Chardonnay, Burgundy','Unoaked, crisp. Green apple and citrus.',9.00,'drink',
  '{"mood_fit":"fresh","richness":1,"spice":0,"portion":"regular","shareable":false,"texture":"tender"}',
  '{"vegan":true,"contains_alcohol":true}','high',10),
('d0000000-0000-0000-0000-00000000000b','b0000000-0000-0000-0000-000000000001',
  'Barolo','Full-bodied Nebbiolo from Piedmont. Cherry, tar, roses.',14.00,'drink',
  '{"mood_fit":"rich","richness":3,"spice":0,"portion":"regular","shareable":false,"texture":"tender"}',
  '{"vegan":true,"contains_alcohol":true}','high',11),
('d0000000-0000-0000-0000-00000000000c','b0000000-0000-0000-0000-000000000001',
  'Ginger Turmeric Kombucha','House-brewed, lightly sparkling. Bright and warming.',6.50,'drink',
  '{"mood_fit":"fresh","richness":1,"spice":1,"portion":"regular","shareable":false,"texture":"tender"}',
  '{"vegan":true,"vegetarian":true}','high',12)
on conflict (id) do nothing;

-- Present allergens only (present=true). Confirmed by the demo owner.
insert into allergen_confirmations (dish_id, allergen, present, ai_suggested, confirmed_by) values
('d0000000-0000-0000-0000-000000000001','milk',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000001','gluten',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000002','molluscs',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000002','eggs',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000002','gluten',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000003','fish',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000003','milk',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000004','sulphites',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000005','milk',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000006','soybeans',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000006','sesame',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000007','milk',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000008','gluten',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000008','eggs',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000008','milk',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000009','milk',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000009','nuts',true,true,'a0000000-0000-0000-0000-000000000001'),
('d0000000-0000-0000-0000-000000000009','gluten',true,true,'a0000000-0000-0000-0000-000000000001')
on conflict (dish_id, allergen) do nothing;

-- A few AI-style pairings (dish -> drink).
insert into pairings (dish_id, drink_dish_id, note) values
('d0000000-0000-0000-0000-000000000003','d0000000-0000-0000-0000-00000000000a','The crisp Chardonnay lifts the sea bass without overpowering it.'),
('d0000000-0000-0000-0000-000000000004','d0000000-0000-0000-0000-00000000000b','Barolo stands up to the richness of the short rib.'),
('d0000000-0000-0000-0000-000000000006','d0000000-0000-0000-0000-00000000000c','Ginger kombucha echoes the pickled ginger and clears the miso.')
on conflict do nothing;

-- The demo menu is signed off (its confirmations are seeded above).
update dishes set allergens_confirmed = true
where restaurant_id = 'b0000000-0000-0000-0000-000000000001';

-- Ingredients power the diner tooltips (spec §10) for the showcase dishes.
update dishes set ingredients = '{burrata,heirloom tomatoes,basil,sourdough}' where id = 'd0000000-0000-0000-0000-000000000001';
update dishes set ingredients = '{squid,lemon,smoked paprika,aioli}' where id = 'd0000000-0000-0000-0000-000000000002';
update dishes set ingredients = '{sea bass,fennel,samphire,beurre blanc}' where id = 'd0000000-0000-0000-0000-000000000003';
update dishes set ingredients = '{short rib,truffle,red wine}' where id = 'd0000000-0000-0000-0000-000000000004';
update dishes set ingredients = '{arborio rice,wild mushrooms,parmesan,truffle oil}' where id = 'd0000000-0000-0000-0000-000000000005';
update dishes set ingredients = '{aubergine,white miso,pickled ginger,shiso}' where id = 'd0000000-0000-0000-0000-000000000006';
