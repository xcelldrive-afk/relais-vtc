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

  it.each(["inconnu", ["urgent", "groupe"], undefined])("revient au scénario par défaut pour une sélection invalide", (key) => {
    expect(dispatchScenario(key).scenario.id).toBe("gare");
  });
});
