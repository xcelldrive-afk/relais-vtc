import { describe, expect, it } from "vitest";
import { siteSpace } from "./site-space";

describe("espace client ou chauffeur", () => {
  it("les pages publiques sont côté client", () => {
    for (const p of ["/", "/reserver", "/chauffeurs", "/chauffeurs/nantes", "/passager", "/vtc-entreprise", "/cgu", "/goloire-cab"]) expect(siteSpace(p)).toBe("client");
  });
  it("l'accueil chauffeur et ses outils sont à part, sans confondre avec l'annuaire", () => {
    for (const p of ["/chauffeur", "/simulateur", "/bienvenue", "/connexion", "/connexion/email", "/inscription", "/inscription/code"]) expect(siteSpace(p)).toBe("chauffeur");
  });
  it("la connexion suit l'espace demandé", () => {
    expect(siteSpace("/connexion", "passager")).toBe("client");
    expect(siteSpace("/inscription", "entreprise")).toBe("client");
    expect(siteSpace("/connexion", "admin")).toBe("neutre");
    expect(siteSpace("/connexion/telephone")).toBe("neutre");
  });
});
