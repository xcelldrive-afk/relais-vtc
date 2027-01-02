import { describe, expect, it } from "vitest";
import { isPageResponse } from "./render-nudge";

const origin = "https://relais.example.test";
const entry = (path: string, initiatorType = "fetch") => ({ name: path.startsWith("http") ? path : origin + path, initiatorType });

describe("réponses de page qui demandent un signal d'affichage", () => {
  it.each(["/espace/propositions?_rsc=abc", "/espace/courses/1", "/suivi/jeton?_rsc=x"])("oui : %s", (path) => {
    expect(isPageResponse(entry(path), origin)).toBe(true);
  });
  it.each(["/api/notifications/non-lues", "/_next/static/chunks/a.js", "/monitoring", "https://ailleurs.example.test/espace", "pas une adresse"])("non : %s", (path) => {
    expect(isPageResponse(path === "pas une adresse" ? { name: path, initiatorType: "fetch" } : entry(path), origin)).toBe(false);
  });
  it("ignore images, scripts et navigations complètes", () => {
    expect(isPageResponse(entry("/espace", "img"), origin)).toBe(false);
    expect(isPageResponse(entry("/espace", "navigation"), origin)).toBe(false);
  });
});
