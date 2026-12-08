// A simple brake on how often one caller may use a function.
// Counts live in the database (migrations/0010_security.sql). If the counter can't be reached,
// or that migration hasn't been run yet, the call is let through: the brake must never break the app.

// deno-lint-ignore no-explicit-any
type Db = any;

/** The caller's address, as Supabase's edge passes it on. */
export const ip = (req: Request) => (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";

/** True when `key` has been used more than `max` times in the current window of `seconds`. */
export async function over(db: Db, key: string, max: number, seconds: number): Promise<boolean> {
  try {
    const { data, error } = await db.rpc("rate_hit", { p_key: key, p_seconds: seconds });
    if (error || typeof data !== "number") return false;
    return data > max;
  } catch {
    return false;
  }
}

/** Several limits at once; true when any is passed. */
export async function overAny(db: Db, limits: [string, number, number][]): Promise<boolean> {
  const hits = await Promise.all(limits.map(([key, max, seconds]) => over(db, key, max, seconds)));
  return hits.some(Boolean);
}
