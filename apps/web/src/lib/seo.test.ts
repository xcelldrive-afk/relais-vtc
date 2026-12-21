import { describe, expect, it } from "vitest";
import { robotsRules, sitemapEntries } from "./seo";

describe("robotsRules", () => {
  it("espaces privés interdits, plan du site déclaré", () => {
    const r = robotsRules("https://relais.example");
    expect(r.rules).toEqual([{ userAgent: "*", allow: "/", disallow: ["/espace", "/admin", "/api", "/devis", "/bienvenue", "/suivi", "/partenaire/", "/entreprises"] }]);
    expect(r.sitemap).toBe("https://relais.example/sitemap.xml");
  });
});

describe("sitemapEntries", () => {
  it("pages publiques, villes et pages des chauffeurs, adresses absolues", () => {
    const entries = sitemapEntries("https://relais.example/", [
      { slug: "xcell-cars", company: "XCELL", city: "NANTES", vehicle: null, category: null, seats: null, minimumCents: 3500, since: new Date("2026-12-01T00:00:00Z"), photoKey: null },
      { slug: "r-vtc", company: "R", city: "Rezé", vehicle: null, category: null, seats: null, minimumCents: 3000, since: new Date("2026-12-02T00:00:00Z"), photoKey: null },
    ]);
    const urls = entries.map((e) => e.url);
    expect(urls).toEqual(expect.arrayContaining([
      "https://relais.example/", "https://relais.example/simulateur", "https://relais.example/chauffeurs",
      "https://relais.example/chauffeurs/nantes", "https://relais.example/chauffeurs/reze",
      "https://relais.example/xcell-cars", "https://relais.example/r-vtc",
      "https://relais.example/mentions-legales", "https://relais.example/confidentialite",
      "https://relais.example/chauffeurs/nantes/aeroport-nantes-atlantique", "https://relais.example/chauffeurs/nantes/gare-de-nantes",
    ]));
    expect(urls.some((u) => u.includes("lyon"))).toBe(false);
    expect(urls.some((u) => u.includes("/espace") || u.includes("/admin") || u.includes("/entreprises"))).toBe(false);
  });
});
