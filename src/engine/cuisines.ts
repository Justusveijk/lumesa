import type { Feature } from './types';

export type DeckDish = { name: string; key: string; note: string; features: Feature[] };

/** Deeper taste tests, one cuisine at a time. Names match `copy.you.cuisines`. */
export const CUISINES: Record<string, DeckDish[]> = {
  Italian: [
    { name: 'Cacio e pepe', key: 'cacio', note: 'Cheese, pepper, pasta. Three things, done right.', features: ['pasta', 'cheese', 'creamy', 'salty', 'classic'] },
    { name: 'Vitello tonnato', key: 'tonnato', note: 'Cold veal under tuna sauce. Trust me. Or don’t.', features: ['beef', 'fish', 'creamy', 'light', 'adventurous'] },
    { name: 'Pizza margherita', key: 'margherita', note: 'Tomato, mozzarella, basil. The original.', features: ['bread', 'cheese', 'baked', 'fresh', 'classic'] },
    { name: 'Osso buco', key: 'osso buco', note: 'Veal shank, braised until the bone lets go.', features: ['beef', 'slow', 'rich', 'classic'] },
    { name: 'Fritto misto', key: 'fritto', note: 'A pile of fried seafood and a lemon.', features: ['fish', 'shellfish', 'fried', 'crispy', 'salty'] },
    { name: 'Panzanella', key: 'panzanella', note: 'Bread salad. Better than it sounds.', features: ['plant', 'bread', 'fresh', 'light', 'sour', 'herby'] },
  ],
  Japanese: [
    { name: 'Salmon sashimi', key: 'sashimi', note: 'Just the fish. Nothing to hide behind.', features: ['fish', 'raw', 'fresh', 'light'] },
    { name: 'Tonkotsu ramen', key: 'ramen', note: 'Pork broth that took all day.', features: ['pork', 'rich', 'umami', 'salty', 'slow'] },
    { name: 'Chicken karaage', key: 'karaage', note: 'Fried chicken, the Japanese way. Juicier.', features: ['poultry', 'fried', 'crispy', 'salty'] },
    { name: 'Okonomiyaki', key: 'okonomiyaki', note: 'A savoury pancake with everything on it.', features: ['egg', 'plant', 'umami', 'rich', 'adventurous'] },
    { name: 'Agedashi tofu', key: 'tofu', note: 'Crisp outside, soft inside, sitting in broth.', features: ['plant', 'fried', 'umami', 'light'] },
    { name: 'Unagi don', key: 'unagi', note: 'Grilled eel, sweet glaze, rice.', features: ['fish', 'grilled', 'sweet', 'umami', 'rich'] },
  ],
  Mexican: [
    { name: 'Tacos al pastor', key: 'al pastor', note: 'Spit-roasted pork and pineapple.', features: ['pork', 'grilled', 'spicy', 'sweet', 'herby'] },
    { name: 'Ceviche', key: 'ceviche', note: 'Raw fish, cooked by lime.', features: ['fish', 'raw', 'sour', 'fresh', 'light'] },
    { name: 'Mole poblano', key: 'mole', note: 'Chicken in a dark chilli and chocolate sauce.', features: ['poultry', 'rich', 'sweet', 'spicy', 'adventurous'] },
    { name: 'Elote', key: 'elote', note: 'Grilled corn, mayo, cheese, chilli. Messy.', features: ['plant', 'grilled', 'creamy', 'cheese', 'spicy'] },
    { name: 'Birria', key: 'birria', note: 'Slow beef stew. You dip the taco in it.', features: ['beef', 'slow', 'rich', 'spicy'] },
    { name: 'Chilaquiles', key: 'chilaquiles', note: 'Tortilla chips in salsa with an egg. Breakfast, technically.', features: ['egg', 'crispy', 'spicy', 'cheese'] },
  ],
  Indian: [
    { name: 'Butter chicken', key: 'butter chicken', note: 'Creamy, mild, impossible to dislike. Or is it?', features: ['poultry', 'creamy', 'rich', 'classic'] },
    { name: 'Lamb vindaloo', key: 'vindaloo', note: 'Hot and sharp. Not a dare, a dish.', features: ['lamb', 'spicy', 'sour', 'rich'] },
    { name: 'Palak paneer', key: 'paneer', note: 'Fresh cheese in spiced spinach.', features: ['cheese', 'plant', 'creamy', 'herby'] },
    { name: 'Masala dosa', key: 'dosa', note: 'A crisp crepe the size of your arm.', features: ['plant', 'crispy', 'spicy', 'light'] },
    { name: 'Tandoori prawns', key: 'tandoori', note: 'Charred in a clay oven.', features: ['shellfish', 'grilled', 'smoky', 'spicy'] },
    { name: 'Dal makhani', key: 'dal', note: 'Black lentils, butter, patience.', features: ['plant', 'slow', 'creamy', 'rich'] },
  ],
  Thai: [
    { name: 'Pad thai', key: 'pad thai', note: 'Sweet, sour, noodles. You know it.', features: ['egg', 'sweet', 'sour', 'umami', 'classic'] },
    { name: 'Som tam', key: 'som tam', note: 'Green papaya salad that bites back.', features: ['plant', 'raw', 'spicy', 'sour', 'fresh'] },
    { name: 'Massaman curry', key: 'massaman', note: 'Mild, sweet, slow-cooked beef and peanuts.', features: ['beef', 'slow', 'creamy', 'sweet', 'rich'] },
    { name: 'Tom yum', key: 'tom yum', note: 'Hot and sour prawn soup.', features: ['shellfish', 'spicy', 'sour', 'herby', 'light'] },
    { name: 'Larb', key: 'larb', note: 'Minced pork salad with lime, mint and chilli.', features: ['pork', 'spicy', 'herby', 'fresh', 'adventurous'] },
    { name: 'Crispy pork belly', key: 'pork belly', note: 'Crackling first, questions later.', features: ['pork', 'fried', 'crispy', 'rich', 'salty'] },
  ],
  Surinamese: [
    { name: 'Roti with chicken', key: 'roti', note: 'Curry, potato, long beans, and bread to scoop.', features: ['poultry', 'bread', 'spicy', 'rich', 'classic'] },
    { name: 'Pom', key: 'pom', note: 'Baked chicken and pomtajer. Sour, rich, festive.', features: ['poultry', 'baked', 'sour', 'rich', 'adventurous'] },
    { name: 'Saoto soup', key: 'saoto', note: 'Clear chicken broth with all the crunchy toppings.', features: ['poultry', 'light', 'herby', 'fresh', 'crispy'] },
    { name: 'Bakabana', key: 'bakabana', note: 'Fried plantain with peanut sauce.', features: ['plant', 'fried', 'sweet', 'crispy'] },
    { name: 'Moksi alesi', key: 'moksi', note: 'Mixed rice with salted meat. Everything in one pot.', features: ['pork', 'salty', 'smoky', 'rich'] },
    { name: 'Broodje bakkeljauw', key: 'bakkeljauw', note: 'Salt cod on a soft roll, with pepper.', features: ['fish', 'bread', 'salty', 'spicy'] },
  ],
  'Middle Eastern': [
    { name: 'Hummus with lamb', key: 'hummus', note: 'Warm, spiced lamb on something smooth.', features: ['lamb', 'plant', 'creamy', 'rich'] },
    { name: 'Falafel', key: 'falafel', note: 'Crisp, green inside, gone quickly.', features: ['plant', 'fried', 'crispy', 'herby'] },
    { name: 'Shakshuka', key: 'shakshuka', note: 'Eggs poached in spiced tomato.', features: ['egg', 'plant', 'spicy', 'baked'] },
    { name: 'Chicken shawarma', key: 'shawarma', note: 'Off the spit, into bread.', features: ['poultry', 'grilled', 'smoky', 'herby'] },
    { name: 'Baba ganoush', key: 'baba ganoush', note: 'Aubergine, burnt on purpose, then mashed.', features: ['plant', 'smoky', 'creamy', 'light'] },
    { name: 'Fattoush', key: 'fattoush', note: 'Sharp salad with crisp bread in it.', features: ['plant', 'fresh', 'sour', 'crispy', 'light'] },
  ],
  French: [
    { name: 'Steak frites', key: 'steak frites', note: 'Steak. Fries. Nothing to add.', features: ['beef', 'grilled', 'fried', 'salty', 'classic'] },
    { name: 'Moules marinière', key: 'moules', note: 'Mussels in white wine. Keep the bread close.', features: ['shellfish', 'light', 'herby', 'classic'] },
    { name: 'Duck confit', key: 'confit', note: 'Cooked slowly in its own fat. Yes, really.', features: ['poultry', 'slow', 'rich', 'crispy'] },
    { name: 'French onion soup', key: 'onion soup', note: 'Sweet onions under a lid of cheese.', features: ['cheese', 'bread', 'rich', 'sweet', 'classic'] },
    { name: 'Steak tartare', key: 'tartare', note: 'Raw beef, chopped, seasoned at the table.', features: ['beef', 'raw', 'umami', 'adventurous'] },
    { name: 'Ratatouille', key: 'ratatouille', note: 'Summer vegetables, stewed until soft.', features: ['plant', 'baked', 'herby', 'light'] },
  ],
};
