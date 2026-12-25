import { describe, expect, it } from "vitest";
import { computeSplit, PLATFORM_FEE_BP, noShowDueCents, noShowWaitMin, waitingFeeCents, waitingFreeMin, waitLabel } from "./money";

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

describe("waitingFeeCents", () => {
  // Mêmes cas que packages/db/tests/0089_waiting_fee.sql
  it.each([[0, 15, 0], [15, 15, 0], [16, 15, 1000], [30, 15, 1000], [31, 15, 2000], [45, 15, 2000], [60, 15, 3000], [61, 15, 4000], [40, 60, 0], [60, 60, 0], [61, 60, 1000], [75, 60, 1000], [76, 60, 2000]])(
    "%i min d'attente, %i gratuites : %i centimes", (minutes, free, cents) => expect(waitingFeeCents(minutes, free)).toBe(cents));
  it.each([["Aéroport Nantes Atlantique", 60], ["Gare de Nantes", 15], ["12 rue de la Gare, 44400 Rezé", 15], ["Avenue de l'Aéroport, 44340 Bouguenais", 15]])("%s : %i min gratuites", (address, free) => expect(waitingFreeMin(address)).toBe(free));
});

describe("noShowWaitMin", () => {
  // Mêmes cas que packages/db/tests/0087_no_show_wait.sql
  it.each([
    ["Aéroport Nantes Atlantique", 60], ["aeroport de Lyon", 60], ["Terminal 2E, Aéroport Paris-Charles-de-Gaulle", 60], ["Nantes Atlantique Airport, 44346 Bouguenais", 60],
    ["Gare de Nantes", 45], ["Gare Montparnasse (Paris)", 45], ["27 boulevard de Stalingrad, Gare de Nantes, 44000 Nantes", 45],
    ["12 rue de la Gare, 44400 Rezé", 15], ["Avenue de l'Aéroport, 44340 Bouguenais", 15], ["Hôtel Fictif Nantes Aéroport, Bouguenais", 15], ["12 quai de la Fosse, Nantes", 15], ["Garennes-sur-Eure", 15],
  ])("%s : %i min", (address, minutes) => expect(noShowWaitMin(address)).toBe(minutes));
  it("s'écrit simplement", () => expect([15, 45, 60].map(waitLabel)).toEqual(["15 min", "45 min", "1 h"]));
});
