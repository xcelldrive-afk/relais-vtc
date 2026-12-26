import { expect, it } from "vitest";
import { busyByDay } from "./days";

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
