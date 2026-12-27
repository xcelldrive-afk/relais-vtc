import { describe, expect, it } from "vitest";
import { PUBLISHER as P } from "./legal";

const digits = (s: string) => s.replace(/\D/g, "");
const luhn = (s: string) => [...s].reverse().reduce((t, c, i) => { const d = Number(c) * (i % 2 ? 2 : 1); return t + (d > 9 ? d - 9 : d); }, 0) % 10 === 0;

describe("identité légale", () => {
  it("SIREN, SIRET, RCS et TVA se correspondent", () => {
    const siren = digits(P.siren);
    expect(siren).toHaveLength(9);
    expect(luhn(siren)).toBe(true);
    expect(digits(P.siret).startsWith(siren) && luhn(digits(P.siret))).toBe(true);
    expect(digits(P.rcs)).toBe(siren);
    expect(P.vat).toBe(`FR${String((12 + 3 * (Number(siren) % 97)) % 97).padStart(2, "0")}${siren}`);
  });
  it("les liens d'appel correspondent aux numéros affichés", () => {
    for (const [shown, tel] of P.phones) expect(tel).toBe(`+33${digits(shown).slice(1)}`);
  });
});
