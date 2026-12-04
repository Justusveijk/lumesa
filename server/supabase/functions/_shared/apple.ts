// Talking to Apple about Sign in with Apple tokens. Needs four secrets:
//   APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (the .p8 file's contents), APPLE_CLIENT_ID (the bundle id).
// Without them these helpers do nothing, so sign-in and deletion still work.

import { importPKCS8, SignJWT } from "npm:jose@5";

const env = (k: string) => Deno.env.get(k) ?? "";

export const appleConfigured = () => !!(env("APPLE_TEAM_ID") && env("APPLE_KEY_ID") && env("APPLE_PRIVATE_KEY") && env("APPLE_CLIENT_ID"));

/** The short-lived "client secret" Apple wants: a JWT signed with the .p8 key. */
async function clientSecret() {
  const key = await importPKCS8(env("APPLE_PRIVATE_KEY").replace(/\\n/g, "\n"), "ES256");
  return await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: env("APPLE_KEY_ID") })
    .setIssuer(env("APPLE_TEAM_ID"))
    .setSubject(env("APPLE_CLIENT_ID"))
    .setAudience("https://appleid.apple.com")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(key);
}

/** Swaps the one-time code from the app for a refresh token. */
export async function exchangeCode(code: string): Promise<string | null> {
  const res = await fetch("https://appleid.apple.com/auth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("APPLE_CLIENT_ID"), client_secret: await clientSecret(), code, grant_type: "authorization_code" }),
  });
  if (!res.ok) {
    console.error("apple token exchange failed", res.status, (await res.text()).slice(0, 300));
    return null;
  }
  const data = await res.json();
  return typeof data.refresh_token === "string" ? data.refresh_token : null;
}

/** Tells Apple to forget Lumesa's access for this person. */
export async function revoke(refreshToken: string): Promise<boolean> {
  const res = await fetch("https://appleid.apple.com/auth/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("APPLE_CLIENT_ID"), client_secret: await clientSecret(), token: refreshToken, token_type_hint: "refresh_token" }),
  });
  if (!res.ok) console.error("apple revoke failed", res.status, (await res.text()).slice(0, 300));
  return res.ok;
}
