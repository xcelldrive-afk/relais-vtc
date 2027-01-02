import { describe, expect, it } from "vitest";
import { hubPrefill } from "./hub-prefill";

describe("hubPrefill", () => {
  it("?vers= : arrivée remplie", () => {
    expect(hubPrefill({ vers: "aeroport-nantes-atlantique" })).toEqual({
      from: null, to: { label: "Aéroport Nantes Atlantique", lat: 47.1532, lon: -1.6078, kind: "poi" }, hub: "Aéroport Nantes Atlantique", direction: "vers",
    });
  });

  it("?depuis= : départ rempli (tableau : première valeur)", () => {
    const p = hubPrefill({ depuis: ["gare-de-nantes", "x"] });
    expect(p.from).toMatchObject({ label: "Gare de Nantes" });
    expect(p.to).toBeNull();
    expect(p.direction).toBe("depuis");
  });

  it("les deux ensemble : trajet complet ; deux fois le même lieu : l'arrivée seulement", () => {
    expect(hubPrefill({ depuis: "gare-de-nantes", vers: "la-baule" })).toMatchObject({ from: { label: "Gare de Nantes" }, to: { label: "La Baule, centre" } });
    expect(hubPrefill({ depuis: "gare-de-nantes", vers: "gare-de-nantes" })).toMatchObject({ from: null, to: { label: "Gare de Nantes" } });
  });

  it("inconnu, mal formé ou absent : rien", () => {
    for (const sp of [{}, { vers: "inconnu" }, { vers: "<script>" }, { depuis: "" }]) {
      expect(hubPrefill(sp)).toEqual({ from: null, to: null, hub: null, direction: null });
    }
  });
});
