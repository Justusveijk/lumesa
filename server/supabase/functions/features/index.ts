// Lumesa feature switches. A Supabase Edge Function (Deno).
//
// GET  -> {"map":"off","friends":"beta",...}   what the app should show
// POST -> {"ok":true|false}                    checks a beta code: {"code":"..."}
//
// Flip a switch by editing a row in the `features` table (Supabase dashboard > Table editor).
// The app picks it up the next time it opens. Not yet run against a live project.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { ip, over } from "../_shared/limit.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const appKey = Deno.env.get("MESA_APP_KEY");
  if (appKey && req.headers.get("authorization") !== `Bearer ${appKey}`) return json({ error: "unauthorised" }, 401);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  if (req.method === "GET") {
    const { data, error } = await db.from("features").select("key, state");
    if (error) return json({ error: "unavailable" }, 500);
    return json(Object.fromEntries((data ?? []).map((r) => [r.key, r.state])));
  }

  if (req.method === "POST") {
    let code = "";
    try {
      code = String((await req.json())?.code ?? "").trim().toLowerCase();
    } catch {
      return json({ ok: false }, 400);
    }
    if (!code) return json({ ok: false });
    // Guessing codes gets slow quickly.
    if (await over(db, `beta:${ip(req)}`, 20, 3600)) return json({ ok: false }, 429);
    const { data } = await db.from("beta_codes").select("code").eq("code", code).eq("active", true).maybeSingle();
    return json({ ok: !!data });
  }

  return json({ error: "method" }, 405);
});
