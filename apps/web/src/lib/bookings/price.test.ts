import { describe, expect, it, vi } from "vitest";

const getDriverPricing = vi.fn();
vi.mock("@/lib/drivers/tariffs", () => ({ getDriverPricing: (...a: unknown[]) => getDriverPricing(...a) }));
const computeRoute = vi.fn();
vi.mock("@/lib/route", () => ({ computeRoute: (...a: unknown[]) => computeRoute(...a) }));
const { NoTariffError, priceRide } = await import("./price");
const { OptionUnavailableError } = await import("@relais/shared");

const ride = { from: { lon: -1.54, lat: 47.21 }, to: { lon: -1.6, lat: 47.15 }, options: {} };
const tariff = { baseCents: 800, perKmCents: 200, perMinCents: 0, minimumCents: 2500 };

describe("priceRide", () => {
  it("sans grille : NoTariffError, sans calcul de trajet", async () => {
    getDriverPricing.mockResolvedValue({ tariff: null, options: {} });
    await expect(priceRide("d1", ride)).rejects.toBeInstanceOf(NoTariffError);
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("8 € + 2 €/km sur 25 km : 58 €", async () => {
    getDriverPricing.mockResolvedValue({ tariff, options: {} });
    computeRoute.mockResolvedValue({ distanceM: 25_000, durationS: 1800, source: "google" });
    const r = await priceRide("d1", ride);
    expect(r.quote.totalCents).toBe(5800);
    expect(r.route.source).toBe("google");
  });

  it("option non proposée : OptionUnavailableError", async () => {
    getDriverPricing.mockResolvedValue({ tariff, options: {} });
    computeRoute.mockResolvedValue({ distanceM: 25_000, durationS: 1800, source: "google" });
    await expect(priceRide("d1", { ...ride, options: { booster: 1 } })).rejects.toBeInstanceOf(OptionUnavailableError);
  });
});
