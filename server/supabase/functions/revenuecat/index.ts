// Lumesa+ purchases, as RevenueCat reports them. A Supabase Edge Function (Deno).
//
// RevenueCat > Project > Integrations > Webhooks calls this on every purchase, renewal, cancellation
// and expiry. It keeps `subscriptions` (where each customer stands now) and `purchase_events` (the log,
// which morning_numbers() counts payers from). Nothing here can charge anyone or switch the paywall on.
//
// Secret: REVENUECAT_WEBHOOK_AUTH = the exact "Authorization header value" typed in RevenueCat.
// Not yet run against a live project. Needs migrations/0015_payments.sql.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { authorised, plan, type RcEvent } from "./lib.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!authorised(req.headers.get("authorization"), Deno.env.get("REVENUECAT_WEBHOOK_AUTH"))) return json({ error: "unauthorised" }, 401);

  let event: RcEvent;
  try {
    event = ((await req.json()) as { event?: RcEvent })?.event ?? {};
  } catch {
    return json({ error: "body" }, 400);
  }

  const p = plan(event);
  // 200 so RevenueCat doesn't keep retrying something we will never be able to use.
  if (p.kind === "ignore") return json({ ok: true, ignored: p.reason });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // One call, one transaction: logs the event once (RevenueCat retries reuse the id) and updates the
  // rows only if this event is newer than what they already show.
  const { error } = await db.rpc("record_purchase_event", { p_event: event, p_rows: p.rows });
  // 500 makes RevenueCat retry later, which is what we want when the database is briefly away.
  if (error) return json({ error: "unavailable" }, 500);
  return json({ ok: true });
});
