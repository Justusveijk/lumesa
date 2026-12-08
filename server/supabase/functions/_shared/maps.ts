// Apple's Maps Server API: the access token, and a search for places to eat in an area.
// Secrets: APPLE_TEAM_ID, APPLE_MAPS_KEY_ID, APPLE_MAPS_PRIVATE_KEY (see places/index.ts).

import { importPKCS8, SignJWT } from "npm:jose@5";

const env = (k: string) => Deno.env.get(k) ?? "";
export const mapsConfigured = () => !!(env("APPLE_TEAM_ID") && env("APPLE_MAPS_KEY_ID") && env("APPLE_MAPS_PRIVATE_KEY"));

// Apple hands out a 30-minute access token in exchange for a JWT signed with the key. Kept between calls.
let access: { token: string; until: number } | null = null;
export async function accessToken(): Promise<string | null> {
  if (access && access.until > Date.now() + 60_000) return access.token;
  const key = await importPKCS8(env("APPLE_MAPS_PRIVATE_KEY").replace(/\\n/g, "\n"), "ES256");
  const auth = await new SignJWT({ scope: "server_api" })
    .setProtectedHeader({ alg: "ES256", kid: env("APPLE_MAPS_KEY_ID"), typ: "JWT" })
    .setIssuer(env("APPLE_TEAM_ID"))
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(key);
  const res = await fetch("https://maps-api.apple.com/v1/token", { headers: { Authorization: `Bearer ${auth}` } });
  if (!res.ok) {
    console.error("apple maps token failed", res.status, (await res.text()).slice(0, 300));
    return null;
  }
  const data = await res.json();
  if (typeof data.accessToken !== "string") return null;
  access = { token: data.accessToken, until: Date.now() + (Number(data.expiresInSeconds) || 1800) * 1000 };
  return access.token;
}

/** Call after Apple answers 401: the next call gets a fresh token. */
export const forgetToken = () => {
  access = null;
};
