// What one RevenueCat webhook event means for Lumesa, worked out without touching the database,
// so it can be tested on its own (lib_test.ts).

/** The RevenueCat entitlement that means "has Lumesa+". Same name as in src/services/purchases.ts. */
export const ENTITLEMENT = "plus";

export type RcEvent = {
  id?: string;
  type?: string;
  app_user_id?: string;
  original_app_user_id?: string;
  aliases?: string[];
  transferred_from?: string[];
  transferred_to?: string[];
  product_id?: string;
  entitlement_ids?: string[] | null;
  period_type?: string;
  purchased_at_ms?: number | null;
  expiration_at_ms?: number | null;
  environment?: string;
  store?: string;
  event_timestamp_ms?: number;
  cancel_reason?: string;
};

/** One row of the `subscriptions` table: where one RevenueCat customer stands now. */
export type SubRow = {
  app_user_id: string;
  user_id: string | null;
  active: boolean;
  will_renew: boolean;
  product_id: string | null;
  period_type: string | null;
  store: string | null;
  environment: string;
  started_at: string | null;
  expires_at: string | null;
  billing_issue: boolean;
  last_event_at: string;
};

export type Plan =
  | { kind: "ignore"; reason: string }
  /** Write the event to the log and update these customers' rows. */
  | { kind: "record"; rows: SubRow[] };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The app logs in to RevenueCat with the Supabase user id (purchases.identify), so a uuid among the
 * ids means a Lumesa account. Anonymous ids ($RCAnonymousID:…) belong to nobody yet.
 */
export function accountOf(ids: (string | undefined | null)[]): string | null {
  for (const id of ids) if (id && uuid.test(id)) return id.toLowerCase();
  return null;
}

/** RevenueCat sends exactly the Authorization value set in its dashboard; accept it with or without "Bearer ". */
export function authorised(header: string | null, secret: string | undefined): boolean {
  if (!secret) return false;
  const got = (header ?? "").trim();
  const want = secret.trim();
  if (!got) return false;
  const a = got.replace(/^Bearer\s+/i, "");
  const b = want.replace(/^Bearer\s+/i, "");
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const iso = (ms: number | null | undefined) => (typeof ms === "number" && ms > 0 ? new Date(ms).toISOString() : null);

/**
 * Turns an event into the rows to write. `now` is passed in so tests are stable.
 * Only events about the `plus` entitlement change a subscription; a pack (NON_RENEWING_PURCHASE)
 * is logged but changes no row.
 */
export function plan(ev: RcEvent, now = Date.now()): Plan {
  const type = ev.type ?? "";
  if (!ev.id || !type) return { kind: "ignore", reason: "no id or type" };
  if (type === "TEST") return { kind: "record", rows: [] };

  const at = iso(ev.event_timestamp_ms) ?? new Date(now).toISOString();
  const environment = ev.environment === "PRODUCTION" ? "PRODUCTION" : "SANDBOX";

  if (type === "TRANSFER") {
    // Purchases moved from one customer to another (for example a restore while signed in to another
    // account). The old customers lose Lumesa+; the new one gets its row from its next event, and its
    // phone already knows from the store.
    const from = ev.transferred_from ?? [];
    return { kind: "record", rows: from.map((id) => blank(id, accountOf([id]), environment, at)) };
  }

  const customer = ev.app_user_id || ev.original_app_user_id;
  if (!customer) return { kind: "ignore", reason: "no customer" };
  const user = accountOf([ev.app_user_id, ev.original_app_user_id, ...(ev.aliases ?? [])]);

  if (type === "NON_RENEWING_PURCHASE") return { kind: "record", rows: [] };

  const forPlus = (ev.entitlement_ids ?? []).includes(ENTITLEMENT);
  if (!forPlus) return { kind: "record", rows: [] };

  const expires = iso(ev.expiration_at_ms);
  const stillValid = expires === null || Date.parse(expires) > now;
  const base: SubRow = {
    app_user_id: customer,
    user_id: user,
    active: stillValid,
    will_renew: true,
    product_id: ev.product_id ?? null,
    period_type: ev.period_type ?? null,
    store: ev.store ?? null,
    environment,
    started_at: iso(ev.purchased_at_ms),
    expires_at: expires,
    billing_issue: false,
    last_event_at: at,
  };

  switch (type) {
    case "INITIAL_PURCHASE":
    case "RENEWAL":
    case "UNCANCELLATION":
    case "PRODUCT_CHANGE":
    case "SUBSCRIPTION_EXTENDED":
    case "REFUND_REVERSED":
    case "TEMPORARY_ENTITLEMENT_GRANT":
      return { kind: "record", rows: [base] };
    case "CANCELLATION":
      // Turned off auto-renew: Lumesa+ stays until it expires. A refund (CUSTOMER_SUPPORT) ends it now.
      return { kind: "record", rows: [{ ...base, will_renew: false, active: ev.cancel_reason === "CUSTOMER_SUPPORT" ? false : base.active }] };
    case "BILLING_ISSUE":
      return { kind: "record", rows: [{ ...base, billing_issue: true }] };
    case "SUBSCRIPTION_PAUSED":
      return { kind: "record", rows: [{ ...base, will_renew: false }] };
    case "EXPIRATION":
      return { kind: "record", rows: [{ ...base, active: false, will_renew: false }] };
    default:
      return { kind: "record", rows: [] };
  }
}

function blank(app_user_id: string, user_id: string | null, environment: string, at: string): SubRow {
  return {
    app_user_id,
    user_id,
    active: false,
    will_renew: false,
    product_id: null,
    period_type: null,
    store: null,
    environment,
    started_at: null,
    expires_at: null,
    billing_issue: false,
    last_event_at: at,
  };
}
