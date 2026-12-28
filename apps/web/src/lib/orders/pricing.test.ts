import { OptionUnavailableError } from "@relais/shared";
import { describe, expect, it } from "vitest";
import { needsVan, quoteZone, xcellCut, type ZoneTariff } from "./pricing";

// Tarif fictif, pour les tests seulement.
const T: ZoneTariff = { baseCents: 1000, perKmCents: 200, perMinCents: 0, minimumCents: 2500, vanPct: 50, options: { child_seat: 500 }, surcharge: { nightPct: 20, nightFrom: 20, nightTo: 7, sundayPct: 30 } };
const ride = { distanceM: 20_000, durationS: 1500, pickupAt: new Date("2027-01-12T11:00:00Z"), passengers: 2, luggage: 1 };

describe("prix de zone", () => {
  it("prise en charge et kilomètres, avec un minimum", () => {
    expect(quoteZone(T, ride).totalCents).toBe(5000);
    expect(quoteZone(T, { ...ride, distanceM: 1000 }).totalCents).toBe(2500);
  });
  it("van dès 5 passagers ou 5 bagages", () => {
    expect([needsVan(4, 4), needsVan(5, 0), needsVan(1, 5)]).toEqual([false, true, true]);
    expect(quoteZone(T, { ...ride, passengers: 6 }).totalCents).toBe(7500);
  });
  it("nuit et dimanche : le dimanche passe avant la nuit, jamais les deux", () => {
    expect(quoteZone(T, { ...ride, pickupAt: new Date("2027-01-12T21:00:00Z") }).totalCents).toBe(6000);
    expect(quoteZone(T, { ...ride, pickupAt: new Date("2027-01-10T21:00:00Z") }).totalCents).toBe(6500);
  });
  it("une option sans prix est refusée, jamais offerte par erreur", () => {
    expect(quoteZone(T, { ...ride, options: { child_seat: 1 } }).totalCents).toBe(5500);
    expect(() => quoteZone(T, { ...ride, options: { pet: 1 } })).toThrow(OptionUnavailableError);
  });
  it("commission de 15 % : les deux parts font toujours le total", () => {
    expect(xcellCut(5000)).toEqual({ xcell: 750, driver: 4250 });
    for (const c of [1, 99, 3333, 7777]) { const x = xcellCut(c); expect(x.xcell + x.driver).toBe(c); }
  });
});
