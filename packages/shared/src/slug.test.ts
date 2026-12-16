import { describe, expect, it } from "vitest";
import { slugify } from "./slug";

describe("slugify", () => {
  it("accents, espaces et majuscules", () => expect(slugify("Goloire Cab Énergie")).toBe("goloire-cab-energie"));
  it("ponctuation et apostrophes", () => expect(slugify("L'Étoile & Co. VTC !")).toBe("l-etoile-co-vtc"));
  it("suffixe en cas de doublon", () => expect(slugify("VTC Nantes", 2)).toBe("vtc-nantes-2"));
  it("nom sans lettre ni chiffre", () => expect(slugify("***")).toBe("chauffeur"));
  it("coupe à 40 caractères sans tiret final", () => {
    const s = slugify("a".repeat(30) + " " + "b".repeat(30));
    expect(s.length).toBeLessThanOrEqual(40);
    expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
});
