import { describe, expect, it } from "vitest";
import { TRANSPORT_HUBS } from "@relais/shared";
import { airportEntries, TRANSFER_PATHS, AIRPORT_TRANSFERS, HOTEL_TRANSFERS, NANTES_HOTEL_TRANSFERS } from "./airport-transfers";
import { TRANSFER_CONTENT } from "./airport-transfer-content";
import type { DirectoryEntry } from "./directory";
import { guideBySlug } from "./guides";
import { isApproved } from "./local-content";

const entry: DirectoryEntry = { slug:"xcell",company:"Xcell",city:"Nantes",vehicle:null,category:null,seats:4,minimumCents:4500,since:new Date(0),photoKey:null };
describe("transferts aéroport et hôtels", () => {
  it("n'annonce aucun aéroport réservable si l'annuaire est vide et les ordres fermés", () => {
    const airports = airportEntries([], false);
    expect(airports.length).toBeGreaterThan(10);
    expect(airports.every(e=>!e.bookable && e.drivers===0)).toBe(true);
    expect(new Set(airports.map(e=>e.hub.slug)).size).toBe(airports.length);
    expect(airports.every(e=>TRANSPORT_HUBS.some(h=>h.kind==="aeroport"&&h.slug===e.hub.slug))).toBe(true);
  });
  it("Nantes passe en tête avec un chauffeur et les deux directions sont préremplies", () => {
    const airports = airportEntries([entry], false);
    const nte = airports.find(e=>e.hub.slug==="aeroport-nantes-atlantique")!;
    expect(nte.drivers).toBe(1); expect(nte.bookable).toBe(true);
    expect(airports[0]?.bookable).toBe(true);
    expect(nte.from).toBe("/reserver?depuis=aeroport-nantes-atlantique");
    expect(nte.to).toBe("/reserver?vers=aeroport-nantes-atlantique");
    expect(airports.find(e=>e.hub.slug==="aeroport-paris-orly")?.bookable).toBe(false);
  });
  it("le réseau national ouvert ne fabrique pas de chauffeur dans l'annuaire local", () => {
    expect(airportEntries([],true).every(e=>e.bookable&&e.drivers===0)).toBe(true);
  });
  it("trois parcours distincts, sources officielles et aucune affiliation Booking", () => {
    expect(TRANSFER_PATHS).toEqual([AIRPORT_TRANSFERS,HOTEL_TRANSFERS,NANTES_HOTEL_TRANSFERS]);
    expect(new Set(Object.values(TRANSFER_CONTENT).map(c=>c.description)).size).toBe(3);
    for(const c of Object.values(TRANSFER_CONTENT)) {
      expect(isApproved(c.path)).toBe(true); expect(c.description.length).toBeLessThanOrEqual(158); expect(c.faq.length).toBeGreaterThanOrEqual(3);
      expect(c.sources.length).toBeGreaterThan(0);
    }
    const guide = guideBySlug("transfert-aeroport-booking")!;
    expect(guide.parts.map(p=>p.text).join(" ")).toContain("Nous ne sommes pas Booking.com");
    expect(guide.sources.some(s=>s.url.startsWith("https://www.booking.com/"))).toBe(true);
  });
});
