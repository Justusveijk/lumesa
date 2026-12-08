// A restaurant leaves its details on numinalabs.app/lumesa. A Supabase Edge Function (Deno).
//
// Takes a name, an address, an email and a menu (a link, or a PDF up to about 8 MB), and saves
// them in `restaurant_leads`. The PDF goes into the private storage bucket "restaurant-menus".
// Public on purpose (the website calls it), so everything is checked and size-limited, and a
// hidden field catches simple bots. Needs migration 0009.

import { createClient } from "jsr:@supabase/supabase-js@2";
import { ip, overAny } from "../_shared/limit.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad request" }, 400);
  }
  // A field people never see. Bots fill it in; they get a polite "ok" and nothing is saved.
  if (clean(body.website, 200)) return json({ ok: true });

  const name = clean(body.name, 120);
  const address = clean(body.address, 200);
  const email = clean(body.email, 200).toLowerCase();
  const menuUrl = clean(body.menuUrl, 500);
  const pdf = typeof body.menuPdf === "string" ? body.menuPdf : "";
  if (name.length < 2 || address.length < 4 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "missing" }, 400);
  if (menuUrl && !/^https?:\/\//i.test(menuUrl)) return json({ error: "bad link" }, 400);
  if (pdf && (pdf.length > 11_500_000 || !pdf.startsWith("JVBER"))) return json({ error: "bad pdf" }, 400);
  if (!menuUrl && !pdf) return json({ error: "no menu" }, 400);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // A public form: a few sign-ups a day per sender is plenty, and uploads can't fill the storage.
  if (await overAny(db, [[`lead:${ip(req)}`, 6, 86400], ["lead-all", 200, 86400]])) return json({ error: "busy" }, 429);
  let menuPath: string | null = null;
  if (pdf) {
    await db.storage.createBucket("restaurant-menus", { public: false }).catch(() => {});
    menuPath = `${crypto.randomUUID()}.pdf`;
    const bytes = Uint8Array.from(atob(pdf), (c) => c.charCodeAt(0));
    const { error } = await db.storage.from("restaurant-menus").upload(menuPath, bytes, { contentType: "application/pdf" });
    if (error) {
      console.error("menu upload failed", error.message);
      return json({ error: "upload failed" }, 502);
    }
  }
  const { error } = await db.from("restaurant_leads").insert({ name, address, email, menu_url: menuUrl || null, menu_path: menuPath });
  if (error) {
    console.error("lead not saved", error.message);
    return json({ error: "not saved" }, 502);
  }
  return json({ ok: true });
});
