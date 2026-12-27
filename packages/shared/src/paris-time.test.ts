import { describe, expect, it } from "vitest";
import { formatParis, parisLocalToUtc, toParisLocal } from "./paris-time";

describe("heure de Paris", () => {
  it("hiver : UTC+1", () => expect(parisLocalToUtc("2026-12-18T06:00")?.toISOString()).toBe("2026-12-18T05:00:00.000Z"));
  it("été : UTC+2", () => expect(parisLocalToUtc("2027-07-01T06:00")?.toISOString()).toBe("2027-07-01T04:00:00.000Z"));
  it("aller-retour", () => expect(toParisLocal(parisLocalToUtc("2027-07-01T23:45")!)).toBe("2027-07-01T23:45"));
  it("chaîne illisible : null", () => expect(parisLocalToUtc("vendredi")).toBeNull());
  it("date impossible : null", () => expect(parisLocalToUtc("2026-02-30T10:00")).toBeNull());
  it("heure qui n'existe pas (passage à l'heure d'été) : une date valide", () => {
    const d = parisLocalToUtc("2027-03-28T02:30");
    expect(d).not.toBeNull();
    expect(Number.isNaN(d!.getTime())).toBe(false);
  });
  it("affichage court", () => expect(formatParis(new Date("2026-12-18T05:00:00Z"))).toBe("ven. 18/12 · 06:00"));
});
