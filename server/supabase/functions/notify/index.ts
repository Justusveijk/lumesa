// Lumesa table news. A Supabase Edge Function (Deno).
//
// When something happens at a table (someone sat down, a place or a day was put up), the app
// calls this with the person's own login token. It checks they really sit at that table, then
// sends a notification to everyone else there through Expo's push service.
// The words are written here, not by the app, so nobody can send their own text to other people.
//
// Needs migrations 0005 to 0008. No extra secrets.

import { createClient } from "jsr:@supabase/supabase-js@2";
import { over } from "../_shared/limit.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("authorization") ?? "" } } });
  const { data: who, error } = await asUser.auth.getUser();
  if (error || !who.user) return json({ error: "unauthorised" }, 401);
  const me = who.user.id;

  let body: { crewId?: unknown; kind?: unknown; what?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad request" }, 400);
  }
  const crewId = clean(body.crewId, 40);
  const kind = clean(body.kind, 10);
  const what = clean(body.what, 60);
  if (!crewId || !["joined", "place", "day"].includes(kind)) return json({ error: "bad request" }, 400);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: members } = await admin.from("crew_members").select("user_id").eq("crew_id", crewId);
  const ids = (members ?? []).map((m) => m.user_id as string);
  if (!ids.includes(me)) return json({ error: "not at this table" }, 403);
  // Nobody gets to flood their table mates.
  if (await over(admin, `notify:${me}`, 30, 3600)) return json({ sent: 0, error: "slow down" }, 429);
  const others = ids.filter((id) => id !== me);
  if (others.length === 0) return json({ sent: 0 });

  const [{ data: crew }, { data: profile }, { data: tokens }] = await Promise.all([
    admin.from("crews").select("name").eq("id", crewId).maybeSingle(),
    admin.from("profiles").select("name").eq("user_id", me).maybeSingle(),
    admin.from("push_tokens").select("token").in("user_id", others),
  ]);
  const table = clean(crew?.name, 40) || "your table";
  const name = clean(profile?.name, 30) || "Someone";
  const text =
    kind === "joined" ? `${name} sat down at ${table}.`
    : kind === "place" ? `${name} put ${what || "a place"} up for a vote at ${table}.`
    : `${name} suggested ${what || "a day"} at ${table}. Can you make it?`;

  const messages = (tokens ?? []).map((t) => ({ to: t.token as string, title: table, body: text, sound: "default", data: { crewId } }));
  if (messages.length === 0) return json({ sent: 0 });
  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(messages.slice(0, 100)),
  });
  if (!res.ok) {
    console.error("push send failed", res.status, (await res.text()).slice(0, 300));
    return json({ error: "not sent" }, 502);
  }
  // Tokens Expo says are dead (app deleted) are cleared out.
  const out = await res.json().catch(() => null);
  const dead = (Array.isArray(out?.data) ? out.data : [])
    .map((r: any, i: number) => (r?.details?.error === "DeviceNotRegistered" ? messages[i].to : null))
    .filter(Boolean);
  if (dead.length) await admin.from("push_tokens").delete().in("token", dead);
  return json({ sent: messages.length - dead.length });
});
