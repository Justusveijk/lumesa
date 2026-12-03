import type { Feature } from './types';

/** The dishes shown in the taste swipes. Chosen to spread across the feature vocabulary. */
export const SWIPE_DISHES: { name: string; /** The word that names this dish on a menu. A no here keeps it out of your picks. */ key: string; note: string; features: Feature[] }[] = [
  { name: 'Truffle fries', key: 'truffle fries', note: 'Rich, salty, a bit much. In a good way.', features: ['fried', 'crispy', 'rich', 'salty', 'umami'] },
  { name: 'Oysters', key: 'oyster', note: 'Cold, briny, divisive.', features: ['shellfish', 'raw', 'light', 'fresh', 'adventurous'] },
  { name: 'Spicy fried chicken', key: 'fried chicken', note: 'Crunch first, regret never.', features: ['poultry', 'fried', 'crispy', 'spicy'] },
  { name: 'Burrata', key: 'burrata', note: 'Basically a cloud with olive oil.', features: ['cheese', 'creamy', 'fresh', 'light'] },
  { name: 'Lamb shoulder', key: 'lamb shoulder', note: 'Slow-cooked until it gives up.', features: ['lamb', 'slow', 'rich', 'classic'] },
  { name: 'Tuna tartare', key: 'tartare', note: 'Raw, bright, gone in a minute.', features: ['fish', 'raw', 'fresh', 'light'] },
  { name: 'Carbonara', key: 'carbonara', note: 'Egg, cheese, pepper. No cream, no arguments.', features: ['pasta', 'egg', 'cheese', 'creamy', 'rich', 'classic'] },
  { name: 'Charred broccoli', key: 'broccoli', note: 'Burnt on purpose. Better for it.', features: ['plant', 'grilled', 'smoky', 'light'] },
  { name: 'Smash burger', key: 'burger', note: 'Thin, crisp edges, no knife required.', features: ['beef', 'grilled', 'salty', 'rich', 'classic'] },
  { name: 'Green curry', key: 'green curry', note: 'Fragrant, creamy, with a slow burn.', features: ['spicy', 'creamy', 'herby', 'adventurous'] },
  { name: 'Grilled sea bass', key: 'sea bass', note: 'Lemon, salt, done.', features: ['fish', 'grilled', 'light', 'fresh', 'classic'] },
  { name: 'Sticky ribs', key: 'ribs', note: 'Sweet, smoky, bring napkins.', features: ['pork', 'slow', 'sweet', 'smoky', 'rich'] },
];
