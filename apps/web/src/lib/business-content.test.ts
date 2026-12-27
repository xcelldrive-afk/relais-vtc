import { afterEach, expect, it, vi } from "vitest";
import { BUSINESS_FAQ, BUSINESS_PATH, BUSINESS_ROLES, BUSINESS_STEPS } from "./business-content";
import { isApproved } from "./local-content";
import { publicPage, sitemapEntries } from "./seo";

afterEach(() => vi.unstubAllEnvs());
const text = [...BUSINESS_FAQ.flatMap((f) => [f.question, f.answer]), ...BUSINESS_STEPS.flat(), ...BUSINESS_ROLES.flat()].join("\n");

it("vouvoie, sans avis, note ni promesse chiffrée inventée", () => {
  expect(text).not.toMatch(/\b(ton|ta|tes|toi)\b|★|avis client|n°\s?1|leader|meilleur/i);
  expect(text).toContain("75 %");
});
it("reste hors de Google et du plan du site tant que Mehdi ne l'a pas relue", () => {
  for (const [k, v] of Object.entries({ VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://exemple.fr", RELAIS_INDEXATION: "1", VERCEL_GIT_COMMIT_REF: "main" })) vi.stubEnv(k, v);
  expect(isApproved(BUSINESS_PATH)).toBe(false);
  expect(publicPage({ title: "t", description: "d", path: BUSINESS_PATH, approved: isApproved(BUSINESS_PATH) }).robots).toEqual({ index: false, follow: false });
  expect(sitemapEntries("https://exemple.fr", []).some((u) => u.url.endsWith(BUSINESS_PATH))).toBe(false);
});
