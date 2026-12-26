import { describe, expect, it } from "vitest";
import { rankDispatch, type DispatchCandidate } from "./rank";

const request = { passengers: 4, luggage: 3, maxWaitSeconds: 900 };
const driver = { id: "A", verified: true, documentsValid: true, servesZone: true, categoryMatches: true, available: true, seats: 4, luggage: 3, etaSeconds: 500 };

describe("classement des chauffeurs pour la prise en charge", () => {
  it("choisit le temps d'approche le plus court, pas le premier candidat", () => {
    const ranking = rankDispatch(request, [driver, { ...driver, id: "B", etaSeconds: 120 }]);
    expect(ranking.eligible.map((d) => d.id)).toEqual(["B", "A"]);
  });

  it("départage de manière stable deux temps identiques sans modifier l'entrée", () => {
    const drivers = [{ ...driver, id: "B" }, driver];
    expect(rankDispatch(request, drivers).eligible.map((d) => d.id)).toEqual(["A", "B"]);
    expect(drivers.map((d) => d.id)).toEqual(["B", "A"]);
  });

  it.each([
    [{ verified: false }, "non-verifie"],
    [{ documentsValid: false }, "documents"],
    [{ servesZone: false }, "zone"],
    [{ categoryMatches: false }, "categorie"],
    [{ available: false }, "indisponible"],
    [{ seats: 3 }, "capacite"],
    [{ luggage: 2 }, "capacite"],
    [{ etaSeconds: null }, "approche-inconnue"],
    [{ etaSeconds: NaN }, "approche-inconnue"],
    [{ etaSeconds: -2 }, "approche-inconnue"],
    [{ etaSeconds: 901 }, "trop-tard"],
  ] satisfies [Partial<DispatchCandidate>, string][])("écarte %j pour %s", (override, reason) => {
    const result = rankDispatch(request, [{ ...driver, ...override }]);
    expect(result.eligible).toEqual([]);
    expect(result.excluded).toEqual([{ id: driver.id, reason }]);
  });

  it("accepte une arrivée exactement à l'échéance ou un chauffeur déjà sur place", () => {
    expect(rankDispatch(request, [driver, { ...driver, etaSeconds: 900, id: "B" }, { ...driver, etaSeconds: 0, id: "C" }]).eligible.map((d) => d.id)).toEqual(["C", "A", "B"]);
  });

  it.each([{ passengers: 0 }, { passengers: 1.5 }, { luggage: -1 }, { maxWaitSeconds: Infinity }])("refuse une demande incohérente : %j", (override) => {
    expect(rankDispatch({ ...request, ...override }, [driver])).toEqual({ valid: false, eligible: [], excluded: [] });
  });
});
