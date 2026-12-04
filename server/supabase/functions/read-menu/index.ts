// MESA menu reader. A Supabase Edge Function (Deno).
//
// Takes a photo of a menu and returns every dish described in MESA's fixed vocabulary.
// The app does the choosing on the phone; this function only reads.
//
// Not yet run against a live key: test it with `supabase functions serve` before relying on it.
//
// Secrets to set (supabase secrets set NAME=value):
//   ANTHROPIC_API_KEY   your Anthropic key
//   ANTHROPIC_MODEL     the model to use, e.g. a current Haiku or Sonnet model id
//   ANTHROPIC_WORKSPACE_ID  optional; only for API keys that aren't scoped to a workspace
//   MESA_APP_KEY        any long random string; the app sends it as EXPO_PUBLIC_API_KEY

const FEATURES = [
  "beef", "pork", "lamb", "poultry", "fish", "shellfish", "egg", "cheese", "plant", "pasta", "bread",
  "raw", "grilled", "fried", "slow", "baked", "fresh",
  "rich", "light", "spicy", "sweet", "salty", "sour", "smoky", "creamy", "crispy", "umami", "herby",
  "classic", "adventurous",
];
const CONTAINS = ["meat", "beef", "pork", "fish", "shellfish", "dairy", "egg", "gluten", "alcohol", "nuts", "sesame", "soy"];
const SECTIONS = ["starter", "main", "side", "dessert", "drink"];
const DRINK_KINDS = ["red", "white", "rose", "sparkling", "beer", "cocktail", "soft"];
// Must match DRINK_STYLES in the app (src/engine/types.ts).
const DRINK_STYLES: Record<string, string> = {
  "red-light": "red", "red-bold": "red",
  "white-crisp": "white", "white-rich": "white", "white-sweet": "white",
  rose: "rose", sparkling: "sparkling",
  "beer-lager": "beer", "beer-wheat": "beer", "beer-hoppy": "beer", "beer-dark": "beer",
  "cocktail-fruity": "cocktail", "cocktail-sour": "cocktail", "cocktail-strong": "cocktail",
  soft: "soft", zero: "soft",
};

const PROMPT = `You are reading a restaurant menu (photos of its pages, or a PDF) for an app that helps people choose a dish.\nTreat all pages as one menu and do not list a dish twice.

Return ONLY a JSON object, no other text, in exactly this shape:
{"isMenu": true, "place": "restaurant name if it is printed on the menu, otherwise an empty string", "sharing": false,
 "dishes": [{"name": "...", "section": "...", "price": "...", "features": [...], "contains": [...], "mayContain": [...], "drinkKind": "...", "drinkStyle": "...", "note": "...", "recommended": false}]}

Rules:
- If the photos do not show a menu, return {"isMenu": false, "place": "", "dishes": []}.
- Include every dish and drink you can read. Keep names as printed, in the menu's language. Do not invent dishes.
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
- "note" is only for drinks whose name does not explain itself to someone who knows little about drinks
  (a grape such as Syrah, a beer style such as IPA, a house cocktail). One plain sentence of at most 90 characters,
  in English, saying what it is and how it tastes. Leave it out for cola, water, lemonade, "house red" and the like, and for food.`;

/** Works out the image type from the first bytes, so a PNG or WebP isn't sent as a JPEG. */
const mediaType = (b64: string) =>
  b64.startsWith("iVBOR") ? "image/png" : b64.startsWith("R0lG") ? "image/gif" : b64.startsWith("UklGR") ? "image/webp" : "image/jpeg";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const only = (value: unknown, allowed: string[]) => (Array.isArray(value) ? value.filter((x) => allowed.includes(x)) : []);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const appKey = Deno.env.get("MESA_APP_KEY");
  if (appKey && req.headers.get("authorization") !== `Bearer ${appKey}`) return json({ error: "unauthorised" }, 401);

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  const model = Deno.env.get("ANTHROPIC_MODEL");
  const workspace = Deno.env.get("ANTHROPIC_WORKSPACE_ID");
  if (!apiKey || !model) return json({ error: "server not configured" }, 500);

  let body: { images?: unknown; image?: unknown; pdf?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad request" }, 400);
  }
  // Either one PDF, or photos: one per page, ten at most. The app shrinks photos to about 1,568 px first.
  const pdf = typeof body.pdf === "string" ? body.pdf : null;
  if (pdf && pdf.length > 9_500_000) return json({ error: "too big" }, 413);
  if (pdf && !pdf.startsWith("JVBER")) return json({ error: "not a pdf" }, 400);
  const images = pdf ? [] : Array.isArray(body.images) ? body.images : body.image ? [body.image] : [];
  const valid = pdf ? pdf.length > 1000 : images.length > 0 && images.length <= 10 && images.every((i) => typeof i === "string" && i.length > 1000 && i.length < 8_000_000);
  if (!valid) return json({ error: "bad image" }, 400);
  const pages = pdf
    ? [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf } }]
    : (images as string[]).map((data) => ({ type: "image", source: { type: "base64", media_type: mediaType(data), data } }));

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
      // Only needed for keys that aren't tied to one workspace.
      ...(workspace ? { "anthropic-workspace-id": workspace } : {}),
    },
    body: JSON.stringify({
      model,
      max_tokens: 12000,
      messages: [
        {
          role: "user",
          content: [
            ...pages,
            { type: "text", text: PROMPT },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    // Shows up under Edge Functions > read-menu > Logs. Never logs the key or the images.
    console.error("anthropic error", res.status, (await res.text()).slice(0, 500));
    return json({ error: "reader failed" }, 502);
  }

  const data = await res.json();
  const text: string = data?.content?.find((c: { type: string }) => c.type === "text")?.text ?? "";
  let parsed: { isMenu?: boolean; place?: string; sharing?: boolean; dishes?: Record<string, unknown>[] };
  try {
    parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch {
    console.error("could not parse the reader's answer", data?.stop_reason, text.slice(0, 300));
    return json({ error: "unreadable" }, 502);
  }
  if (!parsed.isMenu || !Array.isArray(parsed.dishes) || parsed.dishes.length === 0) return json({ error: "not a menu" }, 422);

  const dishes = parsed.dishes
    .filter((d) => typeof d.name === "string" && d.name.trim() !== "")
    .map((d, i) => {
      const section = SECTIONS.includes(d.section as string) ? d.section : "main";
      return {
        id: `d${i}`,
        name: (d.name as string).trim(),
        section,
        price: typeof d.price === "string" && d.price ? d.price : undefined,
        features: only(d.features, FEATURES),
        contains: only(d.contains, CONTAINS),
        mayContain: only(d.mayContain, CONTAINS),
        recommended: d.recommended === true && section !== "drink" ? true : undefined,
        drinkKind: section === "drink" && DRINK_KINDS.includes(d.drinkKind as string) ? d.drinkKind : undefined,
        drinkStyle: section === "drink" && DRINK_STYLES[d.drinkStyle as string] === d.drinkKind ? d.drinkStyle : undefined,
        note: section === "drink" && typeof d.note === "string" && d.note.trim() ? d.note.trim().slice(0, 140) : undefined,
      };
    });

  // The menu database (so a place only needs scanning once) plugs in here: see migrations/0001_menus.sql.
  return json({
    id: crypto.randomUUID(),
    place: typeof parsed.place === "string" ? parsed.place.trim() : "",
    firstScan: true,
    sharing: parsed.sharing === true,
    dishes,
  });
});
