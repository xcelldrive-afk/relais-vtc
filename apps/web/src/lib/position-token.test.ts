import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { createPositionToken, readPositionToken } = await import("./position-token");
const D = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222", S = "33333333-3333-3333-3333-333333333333";
beforeEach(() => vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "s".repeat(40)));
afterEach(() => vi.unstubAllEnvs());

it("lie un chauffeur à une seule course", () => { expect(readPositionToken(createPositionToken(D, B, S)!)).toEqual({ driverId: D, bookingId: B, sessionId: S }); });
it("expire après 12 heures", () => {
  const t = createPositionToken(D, B, S, 0)!;
  expect(readPositionToken(t, 12 * 3600_000 - 1)).not.toBeNull();
  expect(readPositionToken(t, 12 * 3600_000)).toBeNull();
});
it("refuse un jeton modifié, d'un autre secret ou mal formé", () => {
  const t = createPositionToken(D, B, S)!, [, mac] = t.split(".");
  const forged = Buffer.from(JSON.stringify([B, D, Date.now() + 1e9])).toString("base64url");
  for (const bad of [`${forged}.${mac}`, `${t.split(".")[0]}.${mac![0] === "A" ? "B" : "A"}${mac!.slice(1)}`, `${t}.x`, "", ".", "a.b"]) expect(readPositionToken(bad)).toBeNull();
  vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "z".repeat(40));
  expect(readPositionToken(t)).toBeNull();
});
it("sans secret : aucun jeton", () => { vi.stubEnv("NEON_AUTH_COOKIE_SECRET", ""); expect(createPositionToken(D, B, S)).toBeNull(); });

it("refuse une activation sans identifiant de session", () => { expect(createPositionToken(D, B, "")).toBeNull(); });
