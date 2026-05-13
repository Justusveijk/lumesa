-- Seed: Demo Bistro (for testing and demos)
insert into restaurants (slug, name, address, city, owner_email, subscription_status, pilot_until)
values (
  'demo-bistro',
  'Demo Bistro',
  'Keizersgracht 123, Amsterdam',
  'Amsterdam',
  'justus@numinalabs.app',
  'active',
  now() + interval '6 months'
);

-- Get the restaurant ID
do $$
declare
  rid uuid;
begin
  select id into rid from restaurants where slug = 'demo-bistro';

  -- Starters
  insert into dishes (restaurant_id, name, description, price, category, flavor_tags, dietary_tags, hunger_fit, ingredients, display_order) values
  (rid, 'Burrata with Heirloom Tomatoes', 'Fresh burrata served on a bed of heirloom tomatoes with basil oil and aged balsamic.', 14.50, 'starter', ARRAY['fresh','light','savory'], ARRAY['vegetarian'], 'light', ARRAY['burrata','heirloom tomatoes','basil','balsamic'], 1),
  (rid, 'Beef Tartare', 'Hand-cut beef tartare with capers, cornichons, shallots, and a quail egg yolk.', 16.00, 'starter', ARRAY['rich','savory','umami'], ARRAY['contains_pork'], 'light', ARRAY['beef','capers','cornichons','shallots','quail egg'], 2),
  (rid, 'Labneh with Za''atar', 'Creamy labneh drizzled with olive oil and dusted with za''atar, served with warm flatbread.', 11.00, 'starter', ARRAY['fresh','herbal','light'], ARRAY['vegetarian'], 'light', ARRAY['labneh','za''atar','olive oil','flatbread'], 3);

  -- Mains
  insert into dishes (restaurant_id, name, description, price, category, flavor_tags, dietary_tags, hunger_fit, ingredients, display_order) values
  (rid, 'Pan-Seared Sea Bass', 'Sea bass fillet with fennel puree, samphire, and a lemon beurre blanc.', 28.50, 'main', ARRAY['fresh','light','savory','briny'], ARRAY['contains_seafood'], 'medium', ARRAY['sea bass','fennel','samphire','lemon','beurre blanc'], 4),
  (rid, 'Slow-Braised Short Rib', 'Twelve-hour braised beef short rib with truffle mash and a red wine jus.', 32.00, 'main', ARRAY['rich','hearty','umami','savory'], ARRAY[], 'hungry', ARRAY['short rib','truffle','potato','red wine'], 5),
  (rid, 'Mushroom Risotto', 'Arborio rice with wild mushrooms, parmesan, and truffle oil.', 22.00, 'main', ARRAY['rich','earthy','umami','savory'], ARRAY['vegetarian'], 'medium', ARRAY['arborio rice','wild mushrooms','parmesan','truffle oil'], 6),
  (rid, 'Grilled Lamb Chops', 'Herb-crusted lamb chops with roasted vegetables and chimichurri.', 30.00, 'main', ARRAY['smoky','hearty','herbal','savory'], ARRAY[], 'hungry', ARRAY['lamb','chimichurri','rosemary','roasted vegetables'], 7),
  (rid, 'Miso-Glazed Aubergine', 'Roasted aubergine with white miso glaze, pickled ginger, and shiso.', 19.50, 'main', ARRAY['umami','sweet','earthy'], ARRAY['vegan'], 'medium', ARRAY['aubergine','white miso','pickled ginger','shiso'], 8);

  -- Desserts
  insert into dishes (restaurant_id, name, description, price, category, flavor_tags, dietary_tags, hunger_fit, ingredients, display_order) values
  (rid, 'Dark Chocolate Fondant', 'Warm chocolate fondant with vanilla ice cream and salted caramel.', 13.00, 'dessert', ARRAY['rich','sweet'], ARRAY[], 'light', ARRAY['dark chocolate','vanilla','salted caramel'], 9),
  (rid, 'Panna Cotta', 'Vanilla panna cotta with seasonal berry compote and crushed amaretti.', 11.00, 'dessert', ARRAY['sweet','light','fresh'], ARRAY['vegetarian'], 'light', ARRAY['panna cotta','vanilla','berries','amaretti'], 10);

  -- Drinks
  insert into dishes (restaurant_id, name, description, price, category, flavor_tags, dietary_tags, hunger_fit, ingredients, display_order) values
  (rid, 'Sancerre', 'Loire Valley Sauvignon Blanc. Crisp, mineral, citrus notes.', 9.50, 'drink_wine', ARRAY['fresh','citrusy','light'], ARRAY['contains_alcohol'], 'light', ARRAY['sauvignon blanc'], 11),
  (rid, 'Barolo', 'Full-bodied Nebbiolo from Piedmont. Cherry, tar, roses.', 14.00, 'drink_wine', ARRAY['rich','earthy','savory'], ARRAY['contains_alcohol'], 'light', ARRAY['nebbiolo'], 12),
  (rid, 'Negroni', 'Classic negroni with Tanqueray gin, Campari, and sweet vermouth.', 13.00, 'drink_cocktail', ARRAY['rich','herbal','savory'], ARRAY['contains_alcohol'], 'light', ARRAY['gin','campari','vermouth'], 13),
  (rid, 'Aperol Spritz', 'Aperol, prosecco, and soda. Light and refreshing.', 11.00, 'drink_cocktail', ARRAY['fresh','citrusy','light'], ARRAY['contains_alcohol'], 'light', ARRAY['aperol','prosecco','soda'], 14),
  (rid, 'Kombucha', 'House-brewed ginger and turmeric kombucha.', 6.50, 'drink_nonalc', ARRAY['fresh','spicy','herbal'], ARRAY[], 'light', ARRAY['ginger','turmeric','kombucha'], 15);

  -- Create owner
  insert into owners (email, restaurant_id, role) values ('justus@numinalabs.app', rid, 'owner');
end $$;
