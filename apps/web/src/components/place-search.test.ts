import { describe, expect, it } from "vitest";
import { searchItems } from "@/lib/region-content";
import { searchPlaces } from "./place-search";

describe("recherche de l'accueil", () => {
  const top = (q: string) => searchPlaces(searchItems(), q)[0]?.label;
  it("accents, majuscules, codes et mots partiels", () => {
    expect(top("BRETAGNE")).toBe("Bretagne");
    expect(top("orly")).toBe("Aéroport Paris-Orly");
    expect(top("mrs")).toBe("Aéroport Marseille-Provence");
    expect(top("fetes de bay")).toBe("Fêtes de Bayonne");
    expect(searchPlaces(searchItems(), "zzz")).toEqual([]);
    expect(searchPlaces(searchItems(), "  ")).toEqual([]);
    expect(searchPlaces(searchItems(), "gare").length).toBe(6);
  });
});
