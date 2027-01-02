import { describe, expect, it } from "vitest";
import { parisLocalToUtc } from "./paris-time";
import { quote } from "./pricing";
import { hasSurcharge, isPublicHoliday, NO_SURCHARGE, surchargeAt, surchargeSummary } from "./surcharge";

const rule = { nightPct: 20, nightFrom: 20, nightTo: 7, sundayPct: 10 };
const at = (s: string) => parisLocalToUtc(s)!;

describe("jours fériés", () => {
  it("fêtes fixes et mobiles, dates vérifiées au calendrier", () => {
    for (const d of ["2026-04-06", "2026-05-14", "2026-05-25", "2027-03-29", "2027-05-06", "2027-05-17", "2027-01-01", "2026-12-25", "2027-07-14"]) expect(isPublicHoliday(d), d).toBe(true);
    for (const d of ["2026-04-05", "2026-05-15", "2026-12-24", "2026-12-26", "2027-03-26"]) expect(isPublicHoliday(d), d).toBe(false);
  });
});

describe("majoration", () => {
  it("nuit : à l'heure pile, en heure de Paris, été comme hiver", () => {
    expect(surchargeAt(rule, at("2027-01-05T19:59"))).toBeNull();
    expect(surchargeAt(rule, at("2027-01-05T20:00"))?.pct).toBe(20);
    expect(surchargeAt(rule, at("2027-07-06T06:59"))?.pct).toBe(20);
    expect(surchargeAt(rule, at("2027-07-06T07:00"))).toBeNull();
  });
  it("plage sans passage de minuit", () => {
    const r = { ...rule, nightFrom: 0, nightTo: 5 };
    expect(surchargeAt(r, at("2027-01-05T23:00"))).toBeNull();
    expect(surchargeAt(r, at("2027-01-05T04:30"))?.pct).toBe(20);
  });
  it("dimanche ou férié, la nuit : seule celle du dimanche, même plus basse", () => {
    expect(surchargeAt(rule, at("2027-01-03T22:00"))?.label).toBe("Majoration dimanche (+10 %)");
    expect(surchargeAt(rule, at("2027-01-01T23:00"))?.label).toBe("Majoration jour férié (+10 %)");
    expect(surchargeAt({ ...rule, sundayPct: 30 }, at("2027-01-03T22:00"))?.label).toBe("Majoration dimanche (+30 %)");
    expect(surchargeAt(rule, at("2027-01-01T12:00"))?.label).toBe("Majoration jour férié (+10 %)");
  });
  it("samedi soir et lundi avant l'aube : majoration de nuit ; dimanche sans majoration réglée : de nuit aussi", () => {
    for (const d of ["2027-01-02T23:00", "2027-01-04T02:00"]) expect(surchargeAt(rule, at(d))?.pct).toBe(20);
    expect(surchargeAt({ ...rule, sundayPct: 0 }, at("2027-01-03T22:00"))?.label).toBe("Majoration de nuit (+20 %)");
  });
  it("aucune majoration réglée : rien, nulle part", () => {
    expect(surchargeAt(NO_SURCHARGE, at("2027-01-03T23:00"))).toBeNull();
    expect(surchargeAt(undefined, at("2027-01-03T23:00"))).toBeNull();
    expect([hasSurcharge(NO_SURCHARGE), hasSurcharge(undefined), hasSurcharge(rule)]).toEqual([false, false, true]);
    expect(surchargeSummary(NO_SURCHARGE)).toBe("");
    expect(surchargeSummary(rule)).toBe("+20 % de 20 h à 7 h, +10 % les dimanches et jours fériés, de jour comme de nuit");
    expect(surchargeSummary({ ...rule, nightPct: 0 })).toBe("+10 % les dimanches et jours fériés");
  });
});

describe("prix avec majoration", () => {
  const tariff = { baseCents: 800, perKmCents: 200, perMinCents: 0, minimumCents: 2500, surcharge: rule };
  const ride = { distanceM: 20_000, durationS: 1200, tariff, options: { child_seat: 1 }, optionPrices: { child_seat: 500 } };
  it("la course est majorée, pas les options ; les lignes font le total", () => {
    const q = quote({ ...ride, pickupAt: at("2027-01-05T22:00") });
    expect(q.rideCents).toBe(5760);
    expect(q.totalCents).toBe(6260);
    expect(q.lines.reduce((s, l) => s + l.cents, 0)).toBe(q.totalCents);
  });
  it("de jour, ou sans date : prix de base", () => {
    expect(quote({ ...ride, pickupAt: at("2027-01-05T12:00") }).totalCents).toBe(5300);
    expect(quote(ride).totalCents).toBe(5300);
  });
  it("tarif minimum majoré aussi, arrondi au centime", () => {
    expect(quote({ distanceM: 1000, durationS: 60, tariff: { ...tariff, minimumCents: 2505, surcharge: { ...rule, nightPct: 15 } }, pickupAt: at("2027-01-05T22:00") }).totalCents).toBe(2881);
  });
});
