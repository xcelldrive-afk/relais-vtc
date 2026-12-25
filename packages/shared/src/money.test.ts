import { describe, expect, it } from "vitest";
import { computeSplit, PLATFORM_FEE_BP, noShowDueCents } from "./money";

describe("computeSplit", () => {
  it("reproduit l'exemple de référence : course partagée de 70 € à 15 %", () => {
    expect(
      computeSplit({ totalCents: 7000, platformFeeBp: PLATFORM_FEE_BP.share, sharerCommissionBp: 1500 }),
    ).toEqual({ totalCents: 7000, stripeCents: 130, platformCents: 344, sharerCents: 1031, driverCents: 5495 });
  });

  it("reproduit l'exemple grand public : 30 €, commission XCELL 15 %", () => {
    expect(computeSplit({ totalCents: 3000, platformFeeBp: PLATFORM_FEE_BP.public })).toEqual({
      totalCents: 3000,
      stripeCents: 70,
      platformCents: 440,
      sharerCents: 0,
      driverCents: 2490,
    });
  });

  it("la somme des parts est toujours égale au prix payé", () => {
    for (let total = 500; total <= 50_000; total += 137) {
      for (const bp of [0, 500, 1000, 1500, 2000]) {
        const s = computeSplit({ totalCents: total, platformFeeBp: 500, sharerCommissionBp: bp });
        expect(s.stripeCents + s.platformCents + s.sharerCents + s.driverCents).toBe(total);
        expect(s.driverCents).toBeGreaterThan(0);
      }
    }
  });

  it("refuse une commission hors de la plage 5 à 20 %", () => {
    expect(() => computeSplit({ totalCents: 7000, platformFeeBp: 500, sharerCommissionBp: 2500 })).toThrow(RangeError);
    expect(() => computeSplit({ totalCents: 7000, platformFeeBp: 500, sharerCommissionBp: 300 })).toThrow(RangeError);
  });

  it("refuse les montants non entiers ou nuls", () => {
    expect(() => computeSplit({ totalCents: 70.5, platformFeeBp: 500 })).toThrow(RangeError);
    expect(() => computeSplit({ totalCents: 0, platformFeeBp: 500 })).toThrow(RangeError);
  });
});

describe("noShowDueCents", () => {
  it("client absent : 75 % du prix, réparti comme une course", () => {
    expect(noShowDueCents(7000)).toBe(5250);
    expect(noShowDueCents(3551)).toBe(2663);
    expect(computeSplit({ totalCents: noShowDueCents(7000), platformFeeBp: 500, sharerCommissionBp: 1500 })).toMatchObject({ stripeCents: 104, platformCents: 257, sharerCents: 772, driverCents: 4117 });
  });
});
