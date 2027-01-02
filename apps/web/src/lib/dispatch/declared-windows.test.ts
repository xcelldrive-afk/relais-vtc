import { describe, expect, it } from "vitest";
import { parseDeclaredWindow } from "./declared-windows";

describe("créneaux déclarés en heure de Paris", () => {
  const now = new Date("2026-12-21T08:00:00Z");
  it("convertit un créneau futur en UTC, en acceptant une fin le lendemain", () => {
    expect(parseDeclaredWindow("2026-12-21T20:30","2026-12-22T00:30",now)).toEqual({
      startsAt:"2026-12-21T19:30:00.000Z", endsAt:"2026-12-21T23:30:00.000Z",
    });
  });
  it("refuse un créneau déjà fini, vide, de plus de 24 h ou au-delà de 31 jours", () => {
    for (const [a,b] of [
      ["2026-12-21T06:00","2026-12-21T07:00"],
      ["2026-12-21T12:00","2026-12-21T12:00"],
      ["2026-12-21T12:00","2026-12-22T12:01"],
      ["2027-01-21T08:00","2027-01-21T09:01"],
    ] as const) expect(parseDeclaredWindow(a,b,now)).toBeNull();
  });
  it("refuse les heures inexistantes ou ambiguës au changement d’heure", () => {
    expect(parseDeclaredWindow("2027-03-28T02:30","2027-03-28T05:00",new Date("2027-03-27T09:00:00Z"))).toBeNull();
    expect(parseDeclaredWindow("2027-10-31T02:30","2027-10-31T05:00",new Date("2027-10-30T09:00:00Z"))).toBeNull();
  });
});
