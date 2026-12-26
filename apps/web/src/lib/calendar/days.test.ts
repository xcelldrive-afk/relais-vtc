import { expect, it } from "vitest";
import { busyByDay, overlapLabels } from "./days";

const days = ["2026-12-27", "2026-12-28", "2026-12-29"];
const b = (start: string, end: string) => ({ start: new Date(start), end: new Date(end) });
it("heures de Paris, coupées à minuit", () => {
  const m = busyByDay([b("2026-12-27T09:00:00Z", "2026-12-27T10:30:00Z"), b("2026-12-27T22:00:00Z", "2026-12-29T07:00:00Z")], days);
  expect(m.get(days[0]!)).toEqual(["10:00 à 11:30", "à partir de 23:00"]);
  expect(m.get(days[1]!)).toEqual(["toute la journée"]);
  expect(m.get(days[2]!)).toEqual(["jusqu’à 08:00"]);
});
it("fin à minuit : ne déborde pas sur le lendemain ; hors semaine : rien", () => {
  expect([...busyByDay([b("2026-12-27T20:00:00Z", "2026-12-27T23:00:00Z")], days).keys()]).toEqual([days[0]]);
  expect(busyByDay([b("2026-12-20T09:00:00Z", "2026-12-20T10:00:00Z")], days).size).toBe(0);
});
it("pendant un créneau : coupées à ses bornes, jour précisé s'il change", () => {
  const from = new Date("2026-12-27T19:00:00Z"), to = new Date("2026-12-28T02:00:00Z");
  expect(overlapLabels([b("2026-12-27T18:30:00Z", "2026-12-27T20:00:00Z"), b("2026-12-28T00:00:00Z", "2026-12-28T05:00:00Z"), b("2026-12-28T02:00:00Z", "2026-12-28T03:00:00Z")], from, to))
    .toEqual(["20:00 à 21:00", "28/12 01:00 à 28/12 03:00"]);
});
