import { describe, expect, it } from "vitest";
import { nantesEntry, trackingStage } from "./passenger-journey";

describe("parcours du passager", () => {
  it("réutilise l'annuaire de Nantes et ses lieux publics", () => {
    expect(nantesEntry("adresse")).toBe("/chauffeurs/nantes");
    expect(nantesEntry("aeroport")).toBe("/chauffeurs/nantes/aeroport-nantes-atlantique");
    expect(nantesEntry("gare")).toBe("/chauffeurs/nantes/gare-de-nantes");
  });

  it.each([
    ["draft", 0, true], ["quoted", 0, true], ["confirmed", 1, true], ["accepted", 1, true],
    ["en_route", 2, true], ["arrived", 3, true], ["on_board", 4, true],
    ["completed", 5, false], ["cancelled", null, false], ["no_show", null, false], ["unknown", null, false],
  ])("déduit la progression et l'actualisation de %s", (status, step, refresh) => {
    expect(trackingStage(status)).toEqual({ step, refresh });
  });
});
