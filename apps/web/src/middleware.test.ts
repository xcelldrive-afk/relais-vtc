import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => ({ middleware: () => async () => NextResponse.next() }) }));
import middleware from "./middleware";
import { RESERVED_MOBILE_PILOT_HOST as host } from "./lib/mobile-pilot-gate";

const get = (path: string, h = host) => middleware(new NextRequest(`https://${h}${path}`, { headers: { host: h } }));
beforeEach(() => {
  for (const [k, v] of Object.entries({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "release/pilote-chauffeurs-v1", RELAIS_MOBILE_PILOT_HOST: host, RELAIS_MOBILE_PILOT_ACCOUNT_ONLY: "1" })) vi.stubEnv(k, v);
});
afterEach(() => vi.unstubAllEnvs());

it("hôte mobile : les pages et les API ne sont jamais gardées en mémoire", async () => {
  for (const path of ["/connexion", "/espace", "/api/notifications/non-lues"]) expect((await get(path)).headers.get("cache-control"), path).toBe("private, no-store");
});
it("hôte mobile : les fichiers compilés gardent leur cache d'origine", async () => {
  const r = await get("/_next/static/chunks/app-abc.js");
  expect(r.status).toBe(200);
  expect(r.headers.get("cache-control")).toBeNull();
  expect(r.headers.get("x-robots-tag")).toBe("noindex, nofollow");
});
it("hôte web ordinaire : aucun en-tête ajouté", async () => {
  expect((await get("/", "web.example.test")).headers.get("cache-control")).toBeNull();
});
