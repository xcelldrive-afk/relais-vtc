import { TRANSFER_LANGUAGE_PATHS, TRANSFER_ALTERNATES, INTERNATIONAL_TRANSFERS } from "./transfer-languages";
import { TRANSFER_PATHS } from "./airport-transfers";
import { REGIONAL_AIRPORT_PATHS } from "./regional-airport-content";
import { WEST_TRANSFER_PATHS } from "./west-transfer-content";
import { TRIPS } from "./trips";
import { describe, expect, it } from "vitest";
import { PUBLISHER } from "./legal";
import { DEPARTMENTS } from "@relais/shared";
import { fitDescription, fitTitle } from "./seo-paths";
import { departmentIndexable } from "./territory";
import { bookingService, breadcrumbs, faqSchema, graph, isIndexable, organization, pageGraph, publicPage, robotsRules, sitemapEntries, webPage, website } from "./seo";

describe("robotsRules", () => {
  it("espaces privés interdits, plan du site déclaré", () => {
    const r = robotsRules("https://relais.example");
    expect(r.rules).toEqual([{ userAgent: ["*", "OAI-SearchBot"], allow: "/", disallow: ["/espace", "/admin", "/api", "/devis", "/bienvenue", "/suivi", "/partenaire/", "/entreprises"] }]);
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
      "https://relais.example/", "https://relais.example/chauffeur", "https://relais.example/chauffeurs",
      "https://relais.example/chauffeurs/nantes", "https://relais.example/chauffeurs/departement/loire-atlantique",
      "https://relais.example/xcell-cars", "https://relais.example/r-vtc",
      "https://relais.example/chauffeurs/nantes/aeroport-nantes-atlantique", "https://relais.example/chauffeurs/nantes/gare-de-nantes",
    ]));
    // Jamais une page que le site interdit lui-même aux moteurs.
    for (const p of ["/simulateur", "/mentions-legales", "/confidentialite", "/cgu", "/reserver", "/vtc-entreprise"]) expect(urls).not.toContain(`https://relais.example${p}`);
    expect(new Set(urls).size).toBe(urls.length);

    expect(urls.filter((u) => u.endsWith("/chauffeurs/lyon"))).toHaveLength(1);
    // Les treize pages régionales sont proposées aux moteurs, même sans chauffeur : elles le disent.
    expect(urls.filter((u) => u.includes("/chauffeurs/region/")).length).toBe(13);
    // Guides et trajets toujours proposés ; une ville si elle a un chauffeur ou un contenu qui lui est propre (28/12/2026). Ses lieux, seulement avec un chauffeur.
    expect(urls).toEqual(expect.arrayContaining(["https://relais.example/guides", "https://relais.example/guides/taxi-ou-vtc", "https://relais.example/trajets/gare-de-nantes-puy-du-fou"]));
    expect(urls.filter((u) => u.includes("/trajets/")).length).toBe(TRIPS.length + TRANSFER_PATHS.length + WEST_TRANSFER_PATHS.length + REGIONAL_AIRPORT_PATHS.length + 2);
    expect(urls).toEqual(expect.arrayContaining([...TRANSFER_PATHS,...WEST_TRANSFER_PATHS,...REGIONAL_AIRPORT_PATHS].map(p => `https://relais.example${p}`)));
    expect(urls).toEqual(expect.arrayContaining([TRANSFER_LANGUAGE_PATHS.en,TRANSFER_LANGUAGE_PATHS.es,"/guides/taxi-gare"].map(p=>`https://relais.example${p}`)));
    expect(TRANSFER_ALTERNATES["x-default"]).toBe(TRANSFER_LANGUAGE_PATHS.fr);
    expect(new Set(Object.values(TRANSFER_LANGUAGE_PATHS)).size).toBe(3);
    expect(INTERNATIONAL_TRANSFERS.en.notice).toContain("currently in French");
    expect(INTERNATIONAL_TRANSFERS.es.notice).toContain("actualmente en francés");
    expect(sitemapEntries("https://relais.example", []).some((e) => /\/chauffeurs\/[a-z-]+\/(gare|aeroport)-/.test(e.url))).toBe(false);
    // Ville servie mais page pas encore relue : elle fonctionne, sans être proposée à Google.
    expect(urls).not.toContain("https://relais.example/chauffeurs/reze");
    expect(urls.some((u) => u.includes("/espace") || u.includes("/admin") || u.includes("/entreprises"))).toBe(false);
  });
});

describe("indexation", () => {
  const open = { VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://relais.example", RELAIS_INDEXATION: "1" };
  it("ouverte seulement en production, sur l'adresse définitive, après décision", () => {
    expect(isIndexable(open)).toBe(true);
    for (const patch of [{ RELAIS_INDEXATION: undefined }, { VERCEL_ENV: "preview" }, { RELAIS_PILOT: "1" }, { NEXT_PUBLIC_SITE_URL: undefined }, { NEXT_PUBLIC_SITE_URL: "https://relais-vtc.vercel.app" }, { NEXT_PUBLIC_SITE_URL: "http://relais.example" }]) {
      expect(isIndexable({ ...open, ...patch })).toBe(false);
    }
  });
});

describe("données structurées", () => {
  it("fil d'Ariane et questions, sans balise injectable", () => {
    const json = graph(breadcrumbs("https://relais.example", [{ name: "Accueil", path: "/" }, { name: "</script>", path: "/x" }]), faqSchema([{ question: "Q ?", answer: "R" }]));
    expect(json).not.toContain("</script>");
    const g = JSON.parse(json)["@graph"];
    expect(g[0].itemListElement[1]).toEqual({ "@type": "ListItem", position: 2, name: "</script>", item: "https://relais.example/x" });
    expect(g[1].mainEntity[0].acceptedAnswer.text).toBe("R");
  });
});

describe("identifiants reliés", () => {
  it("la page cite le site, l'éditeur et son fil avec les mêmes identifiants", () => {
    const o = "https://relais.example", g = JSON.parse(pageGraph(o, webPage(o, { path: "/guides/x", name: "X", checked: "2026-12-28" }), breadcrumbs(o, [{ name: "France", path: "/" }, { name: "X", path: "/guides/x" }])))["@graph"] as Record<string, unknown>[];
    const ids = new Set(g.map((n) => n["@id"])), page = g.find((n) => n["@type"] === "WebPage")!;
    expect(ids.size).toBe(g.length);
    for (const k of ["isPartOf", "publisher", "breadcrumb"]) expect(ids.has((page[k] as { "@id": string })["@id"]), k).toBe(true);
  });
  it("le service n'annonce une zone que s'il y a des chauffeurs", () => {
    expect(bookingService("https://relais.example", [])).not.toHaveProperty("areaServed");
    expect(bookingService("https://relais.example", ["Loire-Atlantique"]).areaServed).toHaveLength(1);
  });
});

describe("fiche de l'éditeur", () => {
  const o = organization("https://relais.example");
  it("reprend mot pour mot les mentions légales", () => {
    expect(`${o.address.streetAddress}, ${o.address.postalCode} ${o.address.addressLocality}`).toBe(PUBLISHER.address);
    expect(o.legalName).toBe(PUBLISHER.name);
    expect(website("https://relais.example").publisher["@id"]).toBe(o["@id"]);
  });
  it("une page client installe l'appli client, la page chauffeur l'appli chauffeur", () => {
    const page = { title: "t", description: "d", path: "/x" };
    expect(publicPage(page).manifest).toBe("/manifest-passager.webmanifest");
    expect(publicPage({ ...page, driver: true }).manifest).toBe("/manifest.webmanifest");
  });
});

describe("territoires : desservis, guides utiles, pages mises de côté", () => {
  it("départements et grandes villes : tous au plan du site, une seule fois, avec ou sans chauffeur", () => {
    const urls = sitemapEntries("https://relais.example", []).map((e) => e.url);
    for (const d of DEPARTMENTS) { expect(departmentIndexable(d.code, false), d.name).toBe(true); expect(urls).toContain(`https://relais.example/chauffeurs/departement/${d.slug}`); }
    expect(urls).toContain("https://relais.example/chauffeurs/strasbourg");
    // Une ville sans contenu propre n'a pas de page.
    expect(urls).not.toContain("https://relais.example/chauffeurs/privas");
    const served = sitemapEntries("https://relais.example", [{ slug: "x", company: "X", city: "Niort", vehicle: null, category: null, seats: null, minimumCents: 1, since: new Date(0), photoKey: null }]).map((e) => e.url);
    expect(served.filter((u) => u.endsWith("/chauffeurs/niort"))).toHaveLength(1); expect(new Set(served).size).toBe(served.length);
  });
  it("titres et descriptions tiennent dans un résultat de recherche", () => {
    expect(fitTitle("Court")).toBe("Court · Relais VTC");
    expect(fitTitle("Un titre beaucoup trop long pour garder le nom de la marque")).not.toContain("Relais VTC");
    expect(fitTitle("x".repeat(80), "Plus court")).toBe("Plus court · Relais VTC");
    expect(fitDescription("Début.", ["a".repeat(300), "Suite."], "Fin.")).toBe("Début. Suite. Fin.");
  });
});
