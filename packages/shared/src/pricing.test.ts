import { describe, expect, it } from "vitest";
import { formatEuros, OptionUnavailableError, quote } from "./pricing";

const tariff = { baseCents: 800, perKmCents: 200, perMinCents: 0, minimumCents: 2500 };

describe("quote", () => {
  it("additionne prise en charge, distance et options", () => {
    const q = quote({
      distanceM: 25_000,
      durationS: 1800,
      tariff,
      options: { child_seat: 1, welcome_sign: 1 },
      optionPrices: { child_seat: 0, welcome_sign: 1000 },
    });
    expect(q.rideCents).toBe(800 + 5000);
    expect(q.optionsCents).toBe(1000);
    expect(q.totalCents).toBe(6800);
    expect(q.minimumApplied).toBe(false);
  });

  it("applique le tarif minimum sur une course courte", () => {
    const q = quote({ distanceM: 3000, durationS: 600, tariff });
    expect(q.totalCents).toBe(2500);
    expect(q.minimumApplied).toBe(true);
  });

  it("refuse une option que le chauffeur ne propose pas", () => {
    expect(() => quote({ distanceM: 10_000, durationS: 900, tariff, options: { baby_seat: 1 }, optionPrices: {} })).toThrow(
      OptionUnavailableError,
    );
  });

  it("formate en euros à la française", () => {
    expect(formatEuros(5495).replace(/\s/g, " ")).toBe("54,95 €");
  });
});
