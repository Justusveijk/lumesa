import { deepStrictEqual as assertEquals, ok as assert } from "node:assert";
import { accountOf, authorised, plan, type RcEvent } from "./lib.ts";

const NOW = Date.parse("2027-01-10T12:00:00Z");
const DAY = 86_400_000;
const user = "3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b";
const ev = (over: Partial<RcEvent>): RcEvent => ({
  id: "evt_1",
  type: "INITIAL_PURCHASE",
  app_user_id: user,
  original_app_user_id: "$RCAnonymousID:abc",
  aliases: ["$RCAnonymousID:abc", user],
  product_id: "lumesa_plus_month",
  entitlement_ids: ["plus"],
  period_type: "TRIAL",
  purchased_at_ms: NOW - DAY,
  expiration_at_ms: NOW + 6 * DAY,
  environment: "PRODUCTION",
  store: "APP_STORE",
  event_timestamp_ms: NOW - 1000,
  ...over,
});
const row = (e: RcEvent) => {
  const p = plan(e, NOW);
  assert(p.kind === "record");
  return p.rows;
};

Deno.test("only the secret set in RevenueCat gets in", () => {
  assert(authorised("Bearer s3cret", "s3cret"));
  assert(authorised("s3cret", "s3cret"));
  assert(authorised("Bearer s3cret", "Bearer s3cret"));
  assert(!authorised("Bearer s3cre", "s3cret"));
  assert(!authorised(null, "s3cret"));
  assert(!authorised("anything", undefined));
  assert(!authorised("", ""));
});

Deno.test("a Lumesa account is the uuid among the ids", () => {
  assertEquals(accountOf(["$RCAnonymousID:abc", user.toUpperCase()]), user);
  assertEquals(accountOf(["$RCAnonymousID:abc", undefined]), null);
});

Deno.test("a trial starts Lumesa+ for the signed-in account", () => {
  const [r] = row(ev({}));
  assertEquals([r.app_user_id, r.user_id, r.active, r.will_renew, r.period_type, r.environment], [user, user, true, true, "TRIAL", "PRODUCTION"]);
  assertEquals(r.expires_at, new Date(NOW + 6 * DAY).toISOString());
});

Deno.test("cancelling keeps Lumesa+ until it runs out; a refund ends it now", () => {
  const [c] = row(ev({ type: "CANCELLATION", cancel_reason: "UNSUBSCRIBE" }));
  assertEquals([c.active, c.will_renew], [true, false]);
  const [r] = row(ev({ type: "CANCELLATION", cancel_reason: "CUSTOMER_SUPPORT" }));
  assertEquals([r.active, r.will_renew], [false, false]);
});

Deno.test("expiry and a lapsed date both end it", () => {
  assertEquals(row(ev({ type: "EXPIRATION" }))[0].active, false);
  assertEquals(row(ev({ type: "RENEWAL", expiration_at_ms: NOW - 1 }))[0].active, false);
});

Deno.test("a billing problem is flagged, not ended (Apple's grace period)", () => {
  const [b] = row(ev({ type: "BILLING_ISSUE" }));
  assertEquals([b.active, b.billing_issue], [true, true]);
});

Deno.test("sandbox is kept apart, anything unknown counts as sandbox", () => {
  assertEquals(row(ev({ environment: "SANDBOX" }))[0].environment, "SANDBOX");
  assertEquals(row(ev({ environment: undefined }))[0].environment, "SANDBOX");
});

Deno.test("packs and test events are logged but change no subscription", () => {
  assertEquals(row(ev({ type: "NON_RENEWING_PURCHASE", product_id: "lumesa_pack_3", entitlement_ids: [] })), []);
  assertEquals(row(ev({ type: "TEST" })), []);
  assertEquals(row(ev({ type: "RENEWAL", entitlement_ids: ["something_else"] })), []);
});

Deno.test("a transfer takes Lumesa+ away from the old customer only", () => {
  const rows = row(ev({ type: "TRANSFER", transferred_from: [user], transferred_to: ["$RCAnonymousID:new"] }));
  assertEquals(rows.length, 1);
  assertEquals([rows[0].app_user_id, rows[0].user_id, rows[0].active], [user, user, false]);
});

Deno.test("broken events are ignored", () => {
  assertEquals(plan({ type: "RENEWAL" }, NOW).kind, "ignore");
  assertEquals(plan({ id: "x", type: "RENEWAL", entitlement_ids: ["plus"] }, NOW).kind, "ignore");
});
