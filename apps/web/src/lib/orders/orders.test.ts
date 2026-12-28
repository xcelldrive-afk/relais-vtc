import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.fn(), route = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ sqlOwner: () => db }));
vi.mock("@/lib/route", async (original) => ({ ...(await original<typeof import("@/lib/route")>()), computeRoute: (...a: unknown[]) => route(...a) }));
const { cancelPublicOrder, orderOffer, OrderPriceChanged, ordersOpen, placeOrder } = await import("./orders");

// Tarif fictif, pour les tests seulement.
const tariff = { baseCents: 1000, perKmCents: 200, perMinCents: 0, minimumCents: 2500, vanPct: 50, options: {}, surcharge: { nightPct: 0, nightFrom: 20, nightTo: 7, sundayPct: 0 } };
const NOW = new Date("2027-01-12T09:00:00Z");
const ride = { pickup: { label: "1 rue Exemple 44000 Nantes", lon: -1.55, lat: 47.21 }, dropoff: { label: "2 rue Exemple 49000 Angers", lon: -0.55, lat: 47.47 }, pickupAt: "2027-01-14T12:00", passengers: 2, luggage: 1, options: {} };
const contact = { requestId: "11111111-1111-4111-8111-111111111111", clientName: "Client Exemple", phone: "0600000001", email: "", message: "", website: "", startedAt: String(NOW.getTime() - 60_000), displayedTotal: "19000" };
let asked: string[], placed: Record<string, unknown> | null, free: unknown[], zone: unknown[];
beforeEach(() => {
  asked = []; placed = null; free = []; zone = [{ zone: "france", tariff, near_h: 2, far_h: 24, radius_km: 60 }];
  route.mockReset().mockResolvedValue({ distanceM: 90_000, durationS: 4000, source: "ign" });
  db.mockReset().mockImplementation((q: TemplateStringsArray, ...v: unknown[]) => {
    const s = q.join("?"), name = /app\.(\w+)/.exec(s)![1]!; asked.push(name);
    if (name === "public_zone_tariff") return Promise.resolve(zone);
    if (name === "order_drivers") return Promise.resolve([{ slug: "exemple", city: "Nantes", department: "44", cities: [] }]);
    if (name === "order_free_drivers") return Promise.resolve(free);
    if (name === "place_order") { placed = JSON.parse(v[0] as string); return Promise.resolve([{ reference: "R-1", tracking_token: "t".repeat(24) }]); }
    return Promise.resolve([]);
  });
});

describe("prix proposé", () => {
  it("départ lointain : prix de la grille, sans interroger les agendas", async () => {
    expect(await orderOffer(ride, NOW)).toMatchObject({ ok: true, quote: { totalCents: 19000, van: false } });
    expect(asked).not.toContain("order_free_drivers");
  });
  it("départ proche : seulement si un chauffeur proche est libre", async () => {
    const soon = { ...ride, pickupAt: "2027-01-12T14:00" };
    expect(await orderOffer(soon, NOW)).toEqual({ ok: false, reason: "soon", hours: 24 });
    free = [{ slug: "exemple" }];
    expect(await orderOffer(soon, NOW)).toMatchObject({ ok: true });
    expect(await orderOffer({ ...ride, pickupAt: "2027-01-12T11:00" }, NOW)).toEqual({ ok: false, reason: "soon", hours: 2 });
  });
  it("sans tarif, ou trajet seulement estimé : rien n'est proposé", async () => {
    route.mockResolvedValue({ distanceM: 90_000, durationS: 4000, source: "estimation" });
    expect(await orderOffer(ride, NOW)).toEqual({ ok: false, reason: "closed" });
    zone = [];
    expect(await orderOffer(ride, NOW)).toEqual({ ok: false, reason: "closed" });
  });
});

describe("réservation confirmée", () => {
  it("enregistre le prix recalculé et les chauffeurs proches", async () => {
    expect(await placeOrder({ ...ride, ...contact }, NOW)).toEqual({ reference: "R-1", trackingToken: "t".repeat(24) });
    expect(placed).toMatchObject({ totalCents: 19000, zone: "france", vehicleCategory: "berline", near: [{ slug: "exemple" }], distanceM: 90_000 });
  });
  it("prix affiché différent : rien n'est réservé", async () => {
    await expect(placeOrder({ ...ride, ...contact, displayedTotal: "100" }, NOW)).rejects.toBeInstanceOf(OrderPriceChanged);
    expect(placed).toBeNull();
  });
  it("robot, téléphone illisible ou service fermé : refus net", async () => {
    await expect(placeOrder({ ...ride, ...contact, website: "x" }, NOW)).rejects.toMatchObject({ reason: "bot" });
    await expect(placeOrder({ ...ride, ...contact, phone: "12" }, NOW)).rejects.toMatchObject({ reason: "phone" });
    zone = [];
    await expect(placeOrder({ ...ride, ...contact }, NOW)).rejects.toMatchObject({ reason: "unavailable" });
    expect(placed).toBeNull();
  });
  it("refus de la base traduits pour le client", async () => {
    const inner = db.getMockImplementation()!;
    for (const [code, message, reason] of [["P0118", "", "unavailable"], ["P0001", "Trop de courses", "too_many"], ["P0001", "Délai trop court", "pickupAt"], ["P4090", "", "request_reused"]] as const) {
      db.mockImplementation((q: TemplateStringsArray, ...v: unknown[]) => q.join("").includes("place_order") ? Promise.reject(Object.assign(new Error(message), { code })) : inner(q, ...v));
      await expect(placeOrder({ ...ride, ...contact }, NOW)).rejects.toMatchObject({ reason });
    }
  });
});

it("une panne ferme la réservation au lieu de la promettre ; un lien invalide n'annule rien", async () => {
  db.mockImplementation(() => Promise.reject(new Error("panne")));
  expect(await ordersOpen()).toBe(false);
  expect(await cancelPublicOrder("court")).toBe(false);
});
