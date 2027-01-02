import { describe, expect, it } from "vitest";
import { rankDispatch } from "./rank";
import { dispatchScenario } from "./scenarios";

describe("situations de test du dispatch", () => {
  it.each([
    ["gare", ["Berline A", "Van B"]],
    ["groupe", ["Van B"]],
    ["urgent", []],
  ] as const)("classe les chauffeurs attendus pour %s", (key, expected) => {
    const { scenario, candidates } = dispatchScenario(key);
    expect(rankDispatch(scenario, candidates).eligible.map((d) => d.id)).toEqual(expected);
  });

  it("écarte la berline la plus rapide si son agenda est occupé et explique aussi l’absence", () => {
    const { scenario, candidates } = dispatchScenario("agenda");
    const result = rankDispatch(scenario, candidates);
    expect(result.eligible.map((d) => d.id)).toEqual(["Van B"]);
    expect(result.excluded).toContainEqual({ id: "Berline A", reason: "agenda-course" });
    expect(result.excluded).toContainEqual({ id: "Berline E", reason: "agenda-absence" });
  });

  it.each(["inconnu", ["urgent", "groupe"], undefined])("revient au scénario par défaut pour une sélection invalide", (key) => {
    expect(dispatchScenario(key).scenario.id).toBe("gare");
  });
});
