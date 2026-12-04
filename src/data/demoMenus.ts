import type { Menu } from '../engine/types';

/**
 * A sample menu so the app works end to end before the menu reader is connected.
 * Café Linde is invented.
 */
export const cafeLinde: Menu = {
  id: 'demo-cafe-linde',
  place: 'Café Linde',
  source: 'demo',
  scannedAt: '2026-12-01T18:00:00.000Z',
  dishes: [
    { id: 'burrata', name: 'Burrata, roasted peppers', section: 'starter', price: '€12', features: ['cheese', 'creamy', 'fresh', 'light', 'plant'], contains: ['dairy'] },
    { id: 'oysters', name: 'Oysters, half a dozen', section: 'starter', price: '€18', features: ['shellfish', 'raw', 'fresh', 'light', 'adventurous'], contains: ['shellfish'] },
    { id: 'aubergine', name: 'Miso-glazed aubergine', section: 'starter', price: '€11', features: ['plant', 'grilled', 'umami', 'sweet', 'spicy', 'adventurous'], contains: ['soy'], mayContain: ['sesame', 'gluten'] },
    { id: 'tartare', name: 'Tuna tartare, lime', section: 'starter', price: '€15', features: ['fish', 'raw', 'fresh', 'light', 'sour'], contains: ['fish'], mayContain: ['soy', 'sesame'] },
    { id: 'lamb', name: 'Lamb shoulder, harissa', section: 'main', price: '€24', features: ['lamb', 'slow', 'rich', 'spicy', 'smoky'], contains: ['meat'], mayContain: ['dairy'], recommended: true },
    { id: 'steak', name: 'Steak frites', section: 'main', price: '€26', features: ['beef', 'grilled', 'rich', 'salty', 'crispy', 'classic'], contains: ['meat', 'beef'], mayContain: ['dairy'] },
    { id: 'rigatoni', name: 'Rigatoni, tomato, basil', section: 'main', price: '€16', features: ['pasta', 'plant', 'herby', 'classic', 'sour'], contains: ['gluten'], mayContain: ['dairy'] },
    { id: 'seabass', name: 'Sea bass, fennel', section: 'main', price: '€23', features: ['fish', 'grilled', 'light', 'fresh', 'herby'], contains: ['fish'], mayContain: ['dairy'] },
    { id: 'chicken', name: 'Fried chicken, hot honey', section: 'main', price: '€19', features: ['poultry', 'fried', 'crispy', 'spicy', 'sweet'], contains: ['meat', 'gluten'], mayContain: ['dairy', 'egg'] },
    { id: 'risotto', name: 'Mushroom risotto, parmesan', section: 'main', price: '€18', features: ['plant', 'cheese', 'creamy', 'rich', 'umami', 'classic'], contains: ['dairy'], mayContain: ['alcohol'] },
    { id: 'fries', name: 'Fries, aioli', section: 'side', price: '€6', features: ['fried', 'crispy', 'salty'], contains: ['egg'] },
    { id: 'tiramisu', name: 'Tiramisu', section: 'dessert', price: '€9', features: ['sweet', 'creamy', 'rich', 'classic'], contains: ['dairy', 'egg', 'gluten', 'alcohol'] },
    { id: 'syrah', name: 'Syrah', section: 'drink', price: '€8', features: [], contains: ['alcohol'], drinkKind: 'red', drinkStyle: 'red-bold', note: 'A dark, peppery red wine. Big enough for slow-cooked meat.' },
    { id: 'vermentino', name: 'Vermentino', section: 'drink', price: '€7', features: [], contains: ['alcohol'], drinkKind: 'white', drinkStyle: 'white-crisp', note: 'A crisp white wine with a lemony, slightly salty edge.' },
    { id: 'lager', name: 'house lager', section: 'drink', price: '€5', features: [], contains: ['alcohol', 'gluten'], drinkKind: 'beer', drinkStyle: 'beer-lager' },
    { id: 'lemonade', name: 'homemade lemonade', section: 'drink', price: '€4', features: [], contains: [], drinkKind: 'soft', drinkStyle: 'soft' },
  ],
};

export const demoMenus: Menu[] = [cafeLinde];
