import { describe, expect, it } from "vitest";
import { inMetropolitanFrance } from "./france";
import { bookingPlace, DESTINATIONS, destinationsOf, hubBySlug, hubPlace, hubsOfCity, TRANSPORT_HUBS } from "./hubs";

describe("TRANSPORT_HUBS", () => {
  it("liens uniques et bien formés, en France métropolitaine", () => {
    const slugs = TRANSPORT_HUBS.map((h) => h.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const h of TRANSPORT_HUBS) {
      expect(h.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(h.citySlug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(inMetropolitanFrance({ lat: h.lat, lon: h.lon }), h.slug).toBe(true);
    }
  });

  it("destinations : liens uniques, distincts des gares et aéroports, en France", () => {
    const slugs = [...TRANSPORT_HUBS, ...DESTINATIONS].map((x) => x.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const d of DESTINATIONS) expect(inMetropolitanFrance({ lat: d.lat, lon: d.lon }), d.slug).toBe(true);
    expect(destinationsOf("paris")).toEqual([]);
    expect(bookingPlace("la-baule")).toMatchObject({ label: "La Baule, centre", kind: "poi" });
    expect(bookingPlace("gare-de-nantes")).toMatchObject({ label: "Gare de Nantes" });
    expect(bookingPlace("inconnu")).toBeNull();
  });

  it("Nantes : aéroport et gare", () => {
    expect(hubsOfCity("nantes").map((h) => h.slug)).toEqual(["aeroport-nantes-atlantique", "gare-de-nantes"]);
  });

  it("hubBySlug : connu, inconnu, mal formé", () => {
    expect(hubBySlug("aeroport-nantes-atlantique")).toMatchObject({ kind: "aeroport", citySlug: "nantes" });
    expect(hubBySlug("inconnu")).toBeNull();
    expect(hubBySlug(undefined)).toBeNull();
    expect(hubBySlug("../x")).toBeNull();
  });

  it("hubPlace : point d'intérêt pour le formulaire", () => {
    expect(hubPlace(hubBySlug("gare-de-nantes")!)).toEqual({ label: "Gare de Nantes", lat: 47.2173, lon: -1.5418, kind: "poi" });
  });
});
