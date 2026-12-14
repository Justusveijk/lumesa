// Lumesa place finder for food videos ("To try from TikTok and Reels"). A Supabase Edge Function (Deno).
//
// POST {"url"?: "https://www.tiktok.com/...", "caption"?, "transcript"?, "frameText"?, "near"?: {"lat","lng"}}
//   -> {"places": [{id, name, address, lat, lng, matched, score, sure}], "caption": "..."}
//
// The app shares the video in (share extension), turns its speech into text and reads the text in a
// few frames on the phone (expo-speech-recognition, on-device text recognition), and sends those
// words here with the link. This function adds the caption from TikTok's or Instagram's public
// oEmbed answer, asks Claude which place the clues point to, and checks each name against Apple
// Maps. The app then asks "Is it this one?". Nothing is downloaded from TikTok or Instagram: only
// their public oEmbed answer is read, and only for their own links.
//
// Off until the `toTryVideo` switch in `features` is 'beta' or 'on' (migrations/0014_video.sql).
// Secrets: the ones read-menu (Anthropic) and places (Apple Maps) already use.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { ip, overAny } from "../_shared/limit.ts";
import { accessToken, forgetToken, mapsConfigured } from "../_shared/maps.ts";
import { CANDIDATE_PROMPT, type Candidate, type Clues, oembedFor, type Place, parseCandidates, rank } from "./lib.ts";

const env = (k: string) => Deno.env.get(k) ?? "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const num = (v: unknown, min: number, max: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null);
const text = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

/** Short TikTok links (vm.tiktok.com) redirect to the full one, which is what oEmbed accepts. */
async function fullLink(link: string): Promise<string> {
  try {
    const u = new URL(link);
    if (!/^(vm|vt)\.tiktok\.com$/i.test(u.hostname)) return link;
    const res = await fetch(link, { redirect: "manual", signal: AbortSignal.timeout(5000) });
    const to = res.headers.get("location");
    return to && oembedFor(to) ? to : link;
  } catch {
    return link;
  }
}

/** The caption and account from the public oEmbed answer, or nothing. */
async function captionOf(link: string): Promise<{ caption: string; author: string }> {
  const target = oembedFor(await fullLink(link));
  if (!target) return { caption: "", author: "" };
  try {
    const res = await fetch(target.url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return { caption: "", author: "" };
    const data = await res.json();
    // TikTok gives the caption as `title`; Instagram's answer has no author since November 2025.
    return { caption: text(data?.title, 1000), author: text(data?.author_name ?? data?.author_unique_id, 80) };
  } catch {
    return { caption: "", author: "" };
  }
}

async function candidates(clues: Clues): Promise<Candidate[]> {
  const workspace = env("ANTHROPIC_WORKSPACE_ID");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal: AbortSignal.timeout(30000),
    headers: {
      "x-api-key": env("ANTHROPIC_API_KEY"),
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
      ...(workspace ? { "anthropic-workspace-id": workspace } : {}),
    },
    body: JSON.stringify({ model: env("ANTHROPIC_MODEL"), max_tokens: 4000, messages: [{ role: "user", content: CANDIDATE_PROMPT(clues) }] }),
  });
  if (!res.ok) {
    console.error("find-place: anthropic error", res.status, (await res.text()).slice(0, 300));
    return [];
  }
  const data = await res.json();
  const answer = Array.isArray(data?.content) ? data.content.filter((b: { type?: string }) => b?.type === "text").map((b: { text?: string }) => b.text ?? "").join("") : "";
  return parseCandidates(answer);
}

async function lookUp(c: Candidate, token: string, near: { lat: number; lng: number } | null): Promise<Place[]> {
  const q = [c.name, c.area, c.city].filter(Boolean).join(" ");
  const params = new URLSearchParams({ q, resultTypeFilter: "Poi", lang: "en-GB" });
  // With no town in the clues, the person's own area is the best guess.
  if (!c.city && near) params.set("searchLocation", `${near.lat},${near.lng}`);
  const res = await fetch(`https://maps-api.apple.com/v1/search?${params}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) forgetToken();
  if (!res.ok) return [];
  const data = await res.json();
  // deno-lint-ignore no-explicit-any
  return (Array.isArray(data.results) ? data.results : []).filter((r: any) => typeof r?.id === "string" && typeof r?.name === "string" && typeof r?.coordinate?.latitude === "number")
    .slice(0, 8)
    // deno-lint-ignore no-explicit-any
    .map((r: any) => ({
      id: r.id,
      name: r.name,
      address: Array.isArray(r.formattedAddressLines) ? r.formattedAddressLines.slice(0, 2).join(", ") : "",
      lat: r.coordinate.latitude,
      lng: r.coordinate.longitude,
    }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const appKey = env("MESA_APP_KEY");
  if (appKey && req.headers.get("authorization") !== `Bearer ${appKey}`) return json({ error: "unauthorised" }, 401);
  if (!mapsConfigured() || !env("ANTHROPIC_API_KEY") || !env("ANTHROPIC_MODEL")) return json({ error: "not configured" }, 501);

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const { data: flag } = await db.from("features").select("state").eq("key", "toTryVideo").maybeSingle();
  if (flag?.state !== "beta" && flag?.state !== "on") return json({ places: [], off: true });
  // Each call costs a Claude call: roomy for a person, tight for anyone copying.
  if (await overAny(db, [[`find-place:${ip(req)}`, 30, 3600], ["find-place-all", 3000, 86400]])) return json({ error: "busy" }, 429);

  // deno-lint-ignore no-explicit-any
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad request" }, 400);
  }
  const link = text(body?.url, 500);
  const fromLink = link ? await captionOf(link) : { caption: "", author: "" };
  const clues: Clues = {
    caption: fromLink.caption || text(body?.caption, 1000),
    author: fromLink.author,
    transcript: text(body?.transcript, 3000),
    frameText: text(body?.frameText, 1500),
  };
  if (!clues.caption && !clues.transcript && !clues.frameText) return json({ places: [], caption: "" });

  const found = await candidates(clues);
  if (found.length === 0) return json({ places: [], caption: clues.caption });
  const token = await accessToken();
  if (!token) return json({ error: "places unavailable" }, 502);
  const lat = num(body?.near?.lat, -90, 90), lng = num(body?.near?.lng, -180, 180);
  const near = lat !== null && lng !== null ? { lat, lng } : null;
  const looked = await Promise.all(found.map(async (candidate) => ({ candidate, places: await lookUp(candidate, token, near) })));
  return json({ places: rank(looked).slice(0, 3), caption: clues.caption });
});
