// Lumesa use counter. A Supabase Edge Function (Deno).
//
// POST {"install":"<random id>","kind":"open"|"pick"} -> {"ok":true}
//
// Counts how many installs open Lumesa and get picks, and how many come back, for the morning
// numbers (migrations/0012_growth.sql, morning_numbers). The id is made at random by the app once
// per install: it is not an account, a name or the phone's own id. Never fails loudly: counting
// must never get in the way of the app.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { ip, over } from "../_shared/limit.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const appKey = Deno.env.get("MESA_APP_KEY");
  if (appKey && req.headers.get("authorization") !== `Bearer ${appKey}`) return json({ error: "unauthorised" }, 401);

  let install = "";
  let kind = "";
  try {
    const body = await req.json();
    install = String(body?.install ?? "");
    kind = String(body?.kind ?? "");
  } catch {
    return json({ ok: false }, 400);
  }
  if (!/^[a-z0-9-]{16,64}$/i.test(install) || (kind !== "open" && kind !== "pick")) return json({ ok: false }, 400);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // Opens are counted once a day per install at most; a busy caller is quietly ignored.
  if (await over(db, `count:${ip(req)}`, 120, 3600)) return json({ ok: true });
  if (kind === "open") {
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    const { count } = await db.from("use_events").select("id", { count: "exact", head: true })
      .eq("install", install).eq("kind", "open").gte("at", since.toISOString());
    if ((count ?? 0) > 0) return json({ ok: true });
  }
  const { error } = await db.from("use_events").insert({ install, kind });
  if (error) console.error("count failed", error.message);
  return json({ ok: true });
});
