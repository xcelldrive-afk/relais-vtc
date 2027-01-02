import { describe, expect, it } from "vitest";
import { slugify } from "./slug";

describe("slugify", () => {
  it("accents, espaces et majuscules", () => expect(slugify("Goloire Cab Énergie")).toBe("goloire-cab-energie"));
  it("ponctuation et apostrophes", () => expect(slugify("L'Étoile & Co. VTC !")).toBe("l-etoile-co-vtc"));
  it("suffixe en cas de doublon", () => expect(slugify("VTC Nantes", 2)).toBe("vtc-nantes-2"));
  it("nom sans lettre ni chiffre", () => expect(slugify("***")).toBe("chauffeur-vtc"));
  it("coupe à 40 caractères sans tiret final", () => {
    const s = slugify("a".repeat(30) + " " + "b".repeat(30));
    expect(s.length).toBeLessThanOrEqual(40);
    expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
});

describe("liens réservés", () => {
  it("un nom qui donnerait une page du site reçoit « -vtc »", async () => {
    const { slugify, RESERVED_SLUGS } = await import("./slug");
    expect(slugify("Espace")).toBe("espace-vtc");
    expect(slugify("Admin")).toBe("admin-vtc");
    expect(slugify("Devis", 2)).toBe("devis-vtc-2");
    expect(RESERVED_SLUGS.has("connexion")).toBe(true);
    expect(RESERVED_SLUGS.has("suivi")).toBe(true);
    expect(RESERVED_SLUGS.has("partenaire")).toBe(true);
    expect(RESERVED_SLUGS.has("entreprises")).toBe(true);
    expect(RESERVED_SLUGS.has("passager")).toBe(true);
    expect(slugify("Goloire Cab")).toBe("goloire-cab");
  });
});
