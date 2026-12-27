import { expect, it } from "vitest";
import type { LiveTrip } from "./live-ride-types";
import { freshLiveTrip, liveSummary } from "./live-summary";

const at = Date.parse("2026-12-24T12:00:00Z");
const t: LiveTrip = { status: "en_route", pickup: { lat: 1, lon: 1 }, dropoff: { lat: 2, lon: 2 }, car: { lat: 1, lon: 1 }, recordedAt: new Date(at).toISOString(), route: { durationS: 600, source: "ign", line: [] } };

it("annonce une estimation, en heure de Paris", () => {
  const s = liveSummary(t, at);
  expect(s.title).toContain("environ 10 min");
  expect(s.detail).toContain("13:10");
  expect(s.detail).toContain("hors trafic");
});
it("dit l'âge d'une position ancienne", () => { expect(liveSummary(t, at + 125_000).detail).toContain("il y a 2 min"); });
it("sans position : le dit, sans inventer d'arrivée", () => {
  const s = liveSummary({ ...t, car: null, recordedAt: null }, at);
  expect(s.detail).toContain("ne partage pas sa position");
  expect(s.title).not.toContain("chauffeur est à");
});
it("sur place : pas de durée", () => { expect(liveSummary({ ...t, status: "arrived", route: null }, at).title).toContain("sur place"); });

it("masque la voiture et toute ETA devenue périmée après cinq minutes sans réseau",()=>{const result=freshLiveTrip(t,at+300000);expect(result.car).toBeNull();expect(result.route).toBeNull();expect(result.recordedAt).toBeNull();expect(liveSummary(t,at+300000).detail).toContain("ne partage pas");expect(freshLiveTrip(t,at+299999).car).toEqual(t.car);expect(freshLiveTrip({...t,recordedAt:"invalid"},at).car).toBeNull();});
