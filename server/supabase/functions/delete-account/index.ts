// Deletes the signed-in person's account and everything stored about them.
// Apple requires that people can do this from inside the app.
//
// Called by the app with the person's own login token, so Supabase checks it before this runs
// (verify_jwt is on for this function in config.toml).

import { createClient } from "jsr:@supabase/supabase-js@2";
import { appleConfigured, revoke } from "../_shared/apple.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const authHeader = req.headers.get("authorization") ?? "";
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
  const { data, error } = await asUser.auth.getUser();
  if (error || !data.user) return json({ error: "unauthorised" }, 401);
  const id = data.user.id;

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // Signed in with Apple: revoke Lumesa's access to the Apple ID first (Apple requires it).
  if (appleConfigured()) {
    const { data: token } = await admin.from("apple_tokens").select("refresh_token").eq("user_id", id).maybeSingle();
    if (token?.refresh_token) await revoke(token.refresh_token);
  }
  await admin.from("visits").delete().eq("user_id", id);
  await admin.from("table_seats").delete().eq("user_id", id);
  await admin.from("profiles").delete().eq("user_id", id);
  const { error: gone } = await admin.auth.admin.deleteUser(id);
  if (gone) return json({ error: "could not delete" }, 500);
  return json({ ok: true });
});
