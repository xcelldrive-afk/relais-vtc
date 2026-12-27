import { describe, expect, it } from "vitest";
import { hasFilm, siteSpace } from "./site-space";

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

describe("en-tête posé sur le film", () => {
  it("seulement là où le film ouvre la page", () => {
    for (const p of ["/", "/chauffeur", "/chauffeurs/nantes"]) expect(hasFilm(p)).toBe(true);
    for (const p of ["/chauffeurs", "/chauffeurs/lyon", "/chauffeurs/nantes/gare-de-nantes", "/reserver"]) expect(hasFilm(p)).toBe(false);
  });
});
