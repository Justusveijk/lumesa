import { deepStrictEqual as assertEquals, ok as assert } from "node:assert";
import { nameMatch, oembedFor, parseCandidates, rank } from "./lib.ts";

Deno.test("only TikTok and Instagram links are read", () => {
  assertEquals(oembedFor("https://www.tiktok.com/@eetclub/video/7412345678901234567?is_from_webapp=1")?.source, "tiktok");
  assert(oembedFor("https://www.tiktok.com/@eetclub/video/1?x=1")!.url.includes(encodeURIComponent("https://www.tiktok.com/@eetclub/video/1")));
  assertEquals(oembedFor("https://vm.tiktok.com/ZGabc123/")?.source, "tiktok");
  assertEquals(oembedFor("https://www.instagram.com/reel/C9xYz_AbC12/?igsh=abc")?.source, "instagram");
  assertEquals(oembedFor("https://www.instagram.com/someone/"), null);
  assertEquals(oembedFor("http://www.tiktok.com/@a/video/1"), null);
  assertEquals(oembedFor("https://tiktok.com.evil.example/x"), null);
  assertEquals(oembedFor("not a link"), null);
});

Deno.test("candidates are cleaned, deduplicated and capped at three", () => {
  const c = parseCandidates('Sure! {"places":[{"name":"Café de Klos","city":"Amsterdam","area":"Jordaan","sure":"high"},{"name":"cafe  de klos","sure":"low"},{"name":"X"},{"name":"Bar Botanique","sure":"weird"},{"name":"A1"},{"name":"B2"}]}');
  assertEquals(c.map((x) => x.name), ["Café de Klos", "Bar Botanique", "A1"]);
  assertEquals(c[1].sure, "low");
  assertEquals(parseCandidates("no json here"), []);
});

Deno.test("names match despite accents, case and extra words", () => {
  assertEquals(nameMatch("Café de Klos", "Cafe De Klos"), 1);
  assert(nameMatch("De Klos", "Café de Klos Amsterdam") >= 0.9);
  assert(nameMatch("Loetje", "Seoul Sista") < 0.3);
});

Deno.test("only real matches are kept, best first", () => {
  const p = (id: string, name: string) => ({ id, name, address: "", lat: 52.37, lng: 4.9 });
  const out = rank([
    { candidate: { name: "Bar Botanique", city: "", area: "", sure: "low" }, places: [p("1", "Bar Botanique Café Tropical"), p("2", "Botanic Bar")] },
    { candidate: { name: "Café de Klos", city: "Amsterdam", area: "", sure: "high" }, places: [p("3", "Cafe de Klos"), p("4", "Klooster")] },
    { candidate: { name: "Nowhere", city: "", area: "", sure: "high" }, places: [p("5", "Somewhere Else")] },
  ]);
  assertEquals(out.map((m) => m.id), ["3", "1"]);
});
