-- Demo seed: a live "Demo Bistro" so /r/demo-bistro works out of the box.
-- Fixed, RFC-valid v4 UUIDs (generated with crypto.randomUUID) keep pairings/
-- allergen rows referentially simple and re-runnable, and pass strict uuid checks.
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
  'f04e26ab-64f5-4833-8078-e14449158a5a',
  'authenticated', 'authenticated', 'demo@mesa.local',
  now(), now(), now(),
  '{"provider":"email","providers":["email"]}', '{}', false
) on conflict (id) do nothing;

insert into restaurants (id, owner_id, name, slug, address, city, cuisine, tag_material, table_count, status, went_live_at, onboarding_step)
values (
  'b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'f04e26ab-64f5-4833-8078-e14449158a5a',
  'Demo Bistro', 'demo-bistro', 'Prinsengracht 1', 'Amsterdam', 'European',
  'steel', 24, 'live', now(), 4
) on conflict (id) do nothing;

-- Dishes. flavour_tags controlled vocab: mood_fit, richness 1-3, spice 0-3,
-- portion, shareable, texture. diet_flags: booleans on a small vocab.
insert into dishes (id, restaurant_id, name, description, price, category, flavour_tags, diet_flags, parse_confidence, sort_order) values
('5fb62f1f-7993-4a50-8646-f5bb24526af3','b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'Burrata & Heirloom Tomato','Creamy burrata, heirloom tomatoes, basil oil, toasted sourdough.',14.00,'starter',
  '{"mood_fit":"fresh","richness":2,"spice":0,"portion":"small","shareable":true,"texture":"creamy"}',
  '{"vegetarian":true}','high',1),
('fddfd448-c42f-451a-93dd-488a4211463f','b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'Crispy Squid','Lightly fried squid, lemon, smoked paprika aioli.',12.50,'starter',
  '{"mood_fit":"adventurous","richness":2,"spice":1,"portion":"small","shareable":true,"texture":"crispy"}',
  '{"pescatarian":true}','high',2),
('7883336c-57c1-4149-bc6d-d93c7a8b0b73','b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'Pan-Seared Sea Bass','Sea bass fillet, fennel puree, samphire, lemon beurre blanc.',28.50,'main',
  '{"mood_fit":"light","richness":2,"spice":0,"portion":"regular","shareable":false,"texture":"tender"}',
  '{"pescatarian":true}','high',3),
('c6128c76-254e-4deb-b90c-3e91fe051460','b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'Slow-Braised Short Rib','Twelve-hour braised beef short rib, truffle mash, red wine jus.',32.00,'main',
  '{"mood_fit":"rich","richness":3,"spice":0,"portion":"large","shareable":false,"texture":"tender"}',
  '{}','high',4),
('61748d4b-b9cc-4ce5-aa9d-b50efd9e490a','b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'Wild Mushroom Risotto','Arborio rice, wild mushrooms, parmesan, truffle oil.',22.00,'main',
  '{"mood_fit":"comforting","richness":3,"spice":0,"portion":"regular","shareable":false,"texture":"creamy"}',
  '{"vegetarian":true}','high',5),
('7e64ca27-41d4-4d8b-b8fc-a022ecae41e8','b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'Miso-Glazed Aubergine','Roasted aubergine, white miso glaze, pickled ginger, shiso.',19.50,'main',
  '{"mood_fit":"adventurous","richness":2,"spice":1,"portion":"regular","shareable":false,"texture":"tender"}',
  '{"vegan":true,"vegetarian":true}','high',6),
('ad995dba-7a8a-4f5e-aa4a-d8e62845b1cc','b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'Truffle Fries','Hand-cut fries, truffle oil, parmesan, chives.',7.50,'side',
  '{"mood_fit":"comforting","richness":2,"spice":0,"portion":"regular","shareable":true,"texture":"crispy"}',
  '{"vegetarian":true}','high',7),
('3f576c6d-6276-4928-88da-70cf9e77ae86','b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'Dark Chocolate Fondant','Warm chocolate fondant, vanilla ice cream, salted caramel.',13.00,'dessert',
  '{"mood_fit":"rich","richness":3,"spice":0,"portion":"small","shareable":false,"texture":"creamy"}',
  '{"vegetarian":true}','high',8),
('67dbf7a9-ce94-4de2-85da-4317b988858a','b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'Berry Panna Cotta','Vanilla panna cotta, seasonal berry compote, crushed amaretti.',11.00,'dessert',
  '{"mood_fit":"light","richness":2,"spice":0,"portion":"small","shareable":false,"texture":"creamy"}',
  '{"vegetarian":true}','high',9),
('750a5069-2c82-4b54-b67d-7fce05b213ee','b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'Chardonnay, Burgundy','Unoaked, crisp. Green apple and citrus.',9.00,'drink',
  '{"mood_fit":"fresh","richness":1,"spice":0,"portion":"regular","shareable":false,"texture":"tender"}',
  '{"vegan":true,"contains_alcohol":true}','high',10),
('39214ff9-e8c2-4fad-bfe6-10e32ca24fb9','b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'Barolo','Full-bodied Nebbiolo from Piedmont. Cherry, tar, roses.',14.00,'drink',
  '{"mood_fit":"rich","richness":3,"spice":0,"portion":"regular","shareable":false,"texture":"tender"}',
  '{"vegan":true,"contains_alcohol":true}','high',11),
('a9debec2-2522-4370-aa1e-868031969d8a','b238d7f7-cb57-4df8-93fd-a5b01fa758e8',
  'Ginger Turmeric Kombucha','House-brewed, lightly sparkling. Bright and warming.',6.50,'drink',
  '{"mood_fit":"fresh","richness":1,"spice":1,"portion":"regular","shareable":false,"texture":"tender"}',
  '{"vegan":true,"vegetarian":true}','high',12)
on conflict (id) do nothing;

-- Present allergens only (present=true). Confirmed by the demo owner.
insert into allergen_confirmations (dish_id, allergen, present, ai_suggested, confirmed_by) values
('5fb62f1f-7993-4a50-8646-f5bb24526af3','milk',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('5fb62f1f-7993-4a50-8646-f5bb24526af3','gluten',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('fddfd448-c42f-451a-93dd-488a4211463f','molluscs',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('fddfd448-c42f-451a-93dd-488a4211463f','eggs',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('fddfd448-c42f-451a-93dd-488a4211463f','gluten',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('7883336c-57c1-4149-bc6d-d93c7a8b0b73','fish',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('7883336c-57c1-4149-bc6d-d93c7a8b0b73','milk',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('c6128c76-254e-4deb-b90c-3e91fe051460','sulphites',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('61748d4b-b9cc-4ce5-aa9d-b50efd9e490a','milk',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('7e64ca27-41d4-4d8b-b8fc-a022ecae41e8','soybeans',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('7e64ca27-41d4-4d8b-b8fc-a022ecae41e8','sesame',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('ad995dba-7a8a-4f5e-aa4a-d8e62845b1cc','milk',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('3f576c6d-6276-4928-88da-70cf9e77ae86','gluten',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('3f576c6d-6276-4928-88da-70cf9e77ae86','eggs',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('3f576c6d-6276-4928-88da-70cf9e77ae86','milk',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('67dbf7a9-ce94-4de2-85da-4317b988858a','milk',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('67dbf7a9-ce94-4de2-85da-4317b988858a','nuts',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a'),
('67dbf7a9-ce94-4de2-85da-4317b988858a','gluten',true,true,'f04e26ab-64f5-4833-8078-e14449158a5a')
on conflict (dish_id, allergen) do nothing;

-- A few AI-style pairings (dish -> drink).
insert into pairings (dish_id, drink_dish_id, note) values
('7883336c-57c1-4149-bc6d-d93c7a8b0b73','750a5069-2c82-4b54-b67d-7fce05b213ee','The crisp Chardonnay lifts the sea bass without overpowering it.'),
('c6128c76-254e-4deb-b90c-3e91fe051460','39214ff9-e8c2-4fad-bfe6-10e32ca24fb9','Barolo stands up to the richness of the short rib.'),
('7e64ca27-41d4-4d8b-b8fc-a022ecae41e8','a9debec2-2522-4370-aa1e-868031969d8a','Ginger kombucha echoes the pickled ginger and clears the miso.')
on conflict do nothing;

-- The demo menu is signed off (its confirmations are seeded above).
update dishes set allergens_confirmed = true
where restaurant_id = 'b238d7f7-cb57-4df8-93fd-a5b01fa758e8';

-- Ingredients power the diner tooltips (spec §10) for the showcase dishes.
update dishes set ingredients = '{burrata,heirloom tomatoes,basil,sourdough}' where id = '5fb62f1f-7993-4a50-8646-f5bb24526af3';
update dishes set ingredients = '{squid,lemon,smoked paprika,aioli}' where id = 'fddfd448-c42f-451a-93dd-488a4211463f';
update dishes set ingredients = '{sea bass,fennel,samphire,beurre blanc}' where id = '7883336c-57c1-4149-bc6d-d93c7a8b0b73';
update dishes set ingredients = '{short rib,truffle,red wine}' where id = 'c6128c76-254e-4deb-b90c-3e91fe051460';
update dishes set ingredients = '{arborio rice,wild mushrooms,parmesan,truffle oil}' where id = '61748d4b-b9cc-4ce5-aa9d-b50efd9e490a';
update dishes set ingredients = '{aubergine,white miso,pickled ginger,shiso}' where id = '7e64ca27-41d4-4d8b-b8fc-a022ecae41e8';
