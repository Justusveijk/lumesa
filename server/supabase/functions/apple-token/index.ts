// After Sign in with Apple, the app sends Apple's one-time code here. The refresh token it buys is stored
// so that deleting the account can revoke access, as Apple requires. Called with the person's own login token.

import { createClient } from "jsr:@supabase/supabase-js@2";
import { appleConfigured, exchangeCode } from "../_shared/apple.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!appleConfigured()) return json({ ok: false, reason: "apple not configured" });

  const url = Deno.env.get("SUPABASE_URL")!;
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("authorization") ?? "" } } });
  const { data, error } = await asUser.auth.getUser();
  if (error || !data.user) return json({ error: "unauthorised" }, 401);

  let code = "";
  try {
    code = String((await req.json()).code ?? "");
  } catch {
    return json({ error: "bad body" }, 400);
  }
  if (!code) return json({ error: "no code" }, 400);

  const refresh = await exchangeCode(code);
  if (!refresh) return json({ ok: false });
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { error: saveError } = await admin.from("apple_tokens").upsert({ user_id: data.user.id, refresh_token: refresh });
  if (saveError) console.error("could not save apple token", saveError.message);
  return json({ ok: !saveError });
});
