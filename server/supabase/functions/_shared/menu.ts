// What a menu looks like to Lumesa: the fixed words, the rules the reader follows, and the
// tidying of its answer. Shared by read-menu (photos and PDFs) and nearby (menus found online).

export const FEATURES = [
  "beef", "pork", "lamb", "poultry", "fish", "shellfish", "egg", "cheese", "plant", "pasta", "bread",
  "raw", "grilled", "fried", "slow", "baked", "fresh",
  "rich", "light", "spicy", "sweet", "salty", "sour", "smoky", "creamy", "crispy", "umami", "herby",
  "classic", "adventurous",
];
export const CONTAINS = ["meat", "beef", "pork", "fish", "shellfish", "dairy", "egg", "gluten", "alcohol", "nuts", "sesame", "soy"];
export const SECTIONS = ["starter", "main", "side", "dessert", "drink"];
export const DRINK_KINDS = ["red", "white", "rose", "sparkling", "beer", "cocktail", "soft"];
// Must match DRINK_STYLES in the app (src/engine/types.ts).
export const DRINK_STYLES: Record<string, string> = {
  "red-light": "red", "red-bold": "red",
  "white-crisp": "white", "white-rich": "white", "white-sweet": "white",
  rose: "rose", sparkling: "sparkling",
  "beer-lager": "beer", "beer-wheat": "beer", "beer-hoppy": "beer", "beer-dark": "beer",
  "cocktail-fruity": "cocktail", "cocktail-sour": "cocktail", "cocktail-strong": "cocktail",
  soft: "soft", zero: "soft",
};

/** The JSON shape and the rules for describing dishes. The caller adds what counts as "not a menu". */
export const DISH_RULES = `- Include every dish and drink you can read. Keep names as printed, in the menu's language. Do not invent dishes.
- "sharing" is true when the menu is mostly small plates meant to be shared (tapas, mezze, izakaya, "to share"), otherwise false.
- When a description is short or vague, use what you know about that dish as it is usually made to choose features. Do not invent ingredients the dish would not normally have.
- "recommended" is true only when the menu itself marks the dish: chef's pick, house special, signature, "our favourite", a star or similar. Otherwise leave it out.
- "section" is one of: ${SECTIONS.join(", ")}.
- "price" is the price as printed, with its currency symbol, or an empty string.
- "features" uses ONLY these words: ${FEATURES.join(", ")}. Give 3 to 6 that best describe the dish. Drinks get an empty list.
- "contains" uses ONLY these words: ${CONTAINS.join(", ")}. List what the dish clearly contains from its name and description.
  Any beef, pork, lamb or poultry also gets "meat". Be careful: only list what the menu states or plainly implies.
- "mayContain" uses the same words. List what a dish like this often contains but the menu does not state
  (for example sesame in an Asian glaze, dairy in a sauce, gluten in a fried coating).
- "drinkKind" is only for drinks, one of: ${DRINK_KINDS.join(", ")}. Leave it out for food.
- "drinkStyle" is only for drinks, and only when you are confident. One of: ${Object.keys(DRINK_STYLES).join(", ")}.
  It must belong to the drinkKind (for example Syrah is red-bold, Pinot Noir red-light, IPA beer-hoppy, alcohol-free beer zero). Leave it out when unsure.
- "about" is for food, and every dish gets one: what someone should know before ordering it, in English, at most 120
  characters, plain, no price. Use the menu's own description when it prints one. When it doesn't, explain the dish
  from its name: what it is and any word a guest may not know (for "Pasta con 'nduja": "'Nduja is a soft, spicy
  pork sausage from Calabria, melted into the sauce"). Only say what the name really tells you: never invent
  ingredients. Leave "about" out only when you truly cannot tell what the dish is.
- "note" is only for drinks whose name does not explain itself to someone who knows little about drinks
  (a grape such as Syrah, a beer style such as IPA, a house cocktail). One plain sentence of at most 90 characters,
  in English, saying what it is and how it tastes. Leave it out for cola, water, lemonade, "house red" and the like, and for food.`;

export type Answer = { isMenu?: boolean; place?: string; sharing?: boolean; dishes?: Record<string, unknown>[] };

/**
 * Reads the model's JSON. A very long menu can run out of room mid-answer: then the dishes that
 * were finished are kept, rather than losing the whole menu.
 */
export function parseAnswer(text: string): Answer | null {
  const start = text.indexOf("{");
  if (start < 0) return null;
  try {
    return JSON.parse(text.slice(start, text.lastIndexOf("}") + 1));
  } catch {
    // Cut back to the last finished dish and close the list.
    const body = text.slice(start);
    for (let end = body.lastIndexOf("},"); end > 0; end = body.lastIndexOf("},", end - 1)) {
      try {
        const fixed = JSON.parse(body.slice(0, end + 1) + "]}");
        if (Array.isArray(fixed.dishes) && fixed.dishes.length) return fixed;
      } catch {
        // keep cutting
      }
    }
    return null;
  }
}

/**
 * Puts the answers for the parts of one menu back together, in page order. A dish that shows up
 * on two parts (a page read twice, or a dish repeated in a summary) is kept once. The menu is
 * shared plates when most parts say so; the name is the first one printed.
 */
export function mergeAnswers(parts: Answer[]): Answer {
  const menus = parts.filter((p) => p.isMenu && Array.isArray(p.dishes) && p.dishes.length > 0);
  if (menus.length === 0) return { isMenu: false, place: "", dishes: [] };
  const seen = new Set<string>();
  const dishes: Record<string, unknown>[] = [];
  for (const part of menus) {
    for (const d of part.dishes ?? []) {
      const key = `${typeof d.section === "string" ? d.section : ""}:${nameKey(typeof d.name === "string" ? d.name : "")}`;
      if (key.endsWith(":") || seen.has(key)) continue;
      seen.add(key);
      dishes.push(d);
    }
  }
  const place = parts.map((p) => (typeof p.place === "string" ? p.place.trim() : "")).find(Boolean) ?? "";
  const sharing = menus.filter((p) => p.sharing === true).length * 2 >= menus.length;
  return { isMenu: true, place, sharing, dishes };
}

const only = (value: unknown, allowed: string[]) => (Array.isArray(value) ? value.filter((x) => allowed.includes(x)) : []);

export const nameKey = (name: string) => name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

/** Keeps only what the app understands, in the shape its engine uses. */
export function cleanDishes(raw: Record<string, unknown>[]) {
  return raw
    .slice(0, 400)
    .filter((d) => typeof d.name === "string" && d.name.trim() !== "")
    .map((d, i) => {
      const section = SECTIONS.includes(d.section as string) ? d.section : "main";
      return {
        id: `d${i}`,
        name: (d.name as string).trim().slice(0, 140),
        section,
        price: typeof d.price === "string" && d.price ? d.price.slice(0, 24) : undefined,
        features: only(d.features, FEATURES),
        contains: only(d.contains, CONTAINS),
        mayContain: only(d.mayContain, CONTAINS),
        recommended: d.recommended === true && section !== "drink" ? true : undefined,
        drinkKind: section === "drink" && DRINK_KINDS.includes(d.drinkKind as string) ? d.drinkKind : undefined,
        drinkStyle: section === "drink" && DRINK_STYLES[d.drinkStyle as string] === d.drinkKind ? d.drinkStyle : undefined,
        note: section === "drink" && typeof d.note === "string" && d.note.trim() ? d.note.trim().slice(0, 140) : undefined,
        about: section !== "drink" && typeof d.about === "string" && d.about.trim() ? d.about.trim().slice(0, 140) : undefined,
      };
    });

}
