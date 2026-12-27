import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DirectoryEntry } from "@/lib/directory";

// Comme Next.js : seul un résultat rendu sans erreur est mémorisé.
const remembered: unknown[] = [];
vi.mock("next/cache", () => ({ unstable_cache: (fn: (...a: unknown[]) => Promise<unknown>) => async (...a: unknown[]) => { const r = await fn(...a); remembered.push(r); return r; } }));
const computeRoute = vi.fn(), getPublicDriver = vi.fn();
vi.mock("@/lib/route", () => ({ computeRoute: (...a: unknown[]) => computeRoute(...a) }));
vi.mock("@/lib/public-booking", () => ({ getPublicDriver: (...a: unknown[]) => getPublicDriver(...a) }));
const { getDestinationPrices, getLocalPrices } = await import("./local-prices");

const entry = (slug: string) => ({ slug, company: slug }) as DirectoryEntry;
const driver = (slug: string, perKmCents: number) => ({ slug, company: slug, tariff: { baseCents: 500, perKmCents, perMinCents: 0, minimumCents: 1500 } });
beforeEach(() => { vi.clearAllMocks(); });

describe("prix gare ↔ aéroport", () => {
  it("la grille de chaque chauffeur, du moins cher au plus cher ; un chauffeur illisible est ignoré", async () => {
    computeRoute.mockResolvedValue({ distanceM: 12_000, durationS: 1200, source: "google" });
    getPublicDriver.mockResolvedValueOnce(driver("a", 300)).mockResolvedValueOnce(driver("b", 200)).mockRejectedValueOnce(new Error("base"));
    const r = await getLocalPrices("nantes", [entry("a"), entry("b"), entry("c")]);
    expect(r?.prices).toEqual([{ slug: "b", company: "b", cents: 2900 }, { slug: "a", company: "a", cents: 4100 }]);
    expect([r?.from.slug, r?.to.slug]).toEqual(["gare-de-nantes", "aeroport-nantes-atlantique"]);
  });
  it("prix de jour, et le signale dès qu'un chauffeur majore la nuit ou le dimanche", async () => {
    computeRoute.mockResolvedValue({ distanceM: 12_000, durationS: 1200, source: "google" });
    const b = driver("b", 200);
    getPublicDriver.mockResolvedValueOnce({ ...b, tariff: { ...b.tariff, surcharge: { nightPct: 25, nightFrom: 20, nightTo: 7, sundayPct: 0 } } });
    expect(await getLocalPrices("nantes", [entry("b")])).toMatchObject({ prices: [{ cents: 2900 }], surcharged: true });
    getPublicDriver.mockResolvedValueOnce(b);
    expect(await getLocalPrices("nantes", [entry("b")])).toMatchObject({ surcharged: false });
  });
  it("distance estimée, ville sans gare ni aéroport, aucun chauffeur : aucun prix affiché", async () => {
    computeRoute.mockResolvedValue({ distanceM: 12_000, durationS: 1200, source: "estimation" });
    expect(await getLocalPrices("nantes", [entry("a")])).toBeNull();
    expect(await getLocalPrices("reze", [entry("a")])).toBeNull();
    expect(await getLocalPrices("nantes", [])).toBeNull();
  });
});

describe("destinations courantes", () => {
  it("fourchette réelle des chauffeurs, du plus proche au plus loin ; un trajet seulement estimé est retiré", async () => {
    computeRoute.mockImplementation(async (_from: unknown, to: { lat: number }) => to.lat === 47.0871 ? { distanceM: 30_000, durationS: 1800, source: "google" } : to.lat === 47.1158 ? { distanceM: 50_000, durationS: 3000, source: "ign" } : { distanceM: 1, durationS: 1, source: "estimation" });
    getPublicDriver.mockResolvedValueOnce(driver("a", 300)).mockResolvedValueOnce(driver("b", 200));
    const r = await getDestinationPrices("nantes", [entry("a"), entry("b")]);
    expect(r?.from.slug).toBe("gare-de-nantes");
    expect(r?.rows).toEqual([
      { slug: "clisson", name: "Clisson", distanceM: 30_000, durationS: 1800, minCents: 6500, maxCents: 9500 },
      { slug: "pornic", name: "Pornic", distanceM: 50_000, durationS: 3000, minCents: 10_500, maxCents: 15_500 },
    ]);
  });
  it("aucun chauffeur, ville sans destination ou itinéraires en panne : pas de tableau", async () => {
    expect(await getDestinationPrices("nantes", [])).toBeNull();
    expect(await getDestinationPrices("paris", [entry("a")])).toBeNull();
    computeRoute.mockRejectedValue(new Error("panne")); getPublicDriver.mockResolvedValue(driver("a", 300));
    expect(await getDestinationPrices("nantes", [entry("a")])).toBeNull();
  });
  it("fourchette de tous les chauffeurs, même au-delà de vingt", async () => {
    computeRoute.mockResolvedValue({ distanceM: 30_000, durationS: 1800, source: "ign" });
    getPublicDriver.mockImplementation(async (slug: string) => driver(slug, slug === "d24" ? 100 : 300));
    const all = Array.from({ length: 25 }, (_, i) => entry(`d${i}`));
    expect((await getDestinationPrices("nantes", all))?.rows[0]).toMatchObject({ minCents: 3500, maxCents: 9500 });
    const r = await getLocalPrices("nantes", all);
    expect(r?.prices).toHaveLength(20);
    expect(r?.prices[0]).toMatchObject({ slug: "d24", cents: 3500 });
  });
  it("une grille illisible : pas de fourchette peut-être fausse", async () => {
    computeRoute.mockResolvedValue({ distanceM: 30_000, durationS: 1800, source: "ign" });
    getPublicDriver.mockReset(); getPublicDriver.mockResolvedValueOnce(driver("a", 300)).mockRejectedValueOnce(new Error("base"));
    expect(await getDestinationPrices("nantes", [entry("a"), entry("b")])).toBeNull();
  });
  it("une panne du calcul d'itinéraire n'est jamais gardée en mémoire", async () => {
    computeRoute.mockResolvedValue({ distanceM: 1, durationS: 1, source: "estimation" });
    getPublicDriver.mockResolvedValue(driver("a", 300));
    remembered.length = 0;
    await getDestinationPrices("nantes", [entry("a")]);
    expect(remembered).toEqual([]);
  });
});
