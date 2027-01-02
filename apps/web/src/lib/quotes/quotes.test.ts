import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
const owner = vi.fn();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a), sqlOwner: () => owner }));
const { acceptQuote, createQuote, getBookingQuote, getPublicQuote, getQuoteGroup, getQuoteOtherLeg, QuoteError } = await import("./quotes");

const D = "11111111-1111-1111-1111-111111111111";
const BK = "22222222-2222-2222-2222-222222222222";
const TOKEN = "abcdefghijklmnopqrstuvwxyz012-_A";

beforeEach(() => {
  db.reset();
  owner.mockReset();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://relais.example");
});
afterEach(() => vi.unstubAllEnvs());

describe("createQuote", () => {
  it("lien construit avec l'adresse du site, sous la session du chauffeur", async () => {
    db.replies.push([[{ token: TOKEN, expires_at: "2026-12-18T12:00:00Z" }], [{ company_name: "Goloire Cab" }]]);
    await expect(createQuote(D, BK)).resolves.toEqual({
      url: `https://relais.example/devis/${TOKEN}`, expiresAt: new Date("2026-12-18T12:00:00Z"), company: "Goloire Cab",
    });
    expect(db.calls[0]!.userId).toBe(D);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.create_quote(");
  });

  it("sans NEXT_PUBLIC_SITE_URL : l'adresse de la page en cours, jamais un lien relatif", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    db.replies.push([[{ token: TOKEN, expires_at: "2026-12-18T12:00:00Z" }], [{ company_name: "Goloire Cab" }]]);
    const q = await createQuote(D, BK, "https://apercu.vercel.app");
    expect(q.url).toBe(`https://apercu.vercel.app/devis/${TOKEN}`);
  });

  it("refus de la base (pas le détenteur) : QuoteError not_quotable", async () => {
    db.replies.push(Object.assign(new Error("Seul le détenteur"), { code: "42501" }));
    await expect(createQuote(D, BK)).rejects.toMatchObject({ reason: "not_quotable" });
  });

  it("identifiant de course invalide : aucune requête", async () => {
    await expect(createQuote(D, "abc")).rejects.toBeInstanceOf(QuoteError);
    expect(db.calls).toHaveLength(0);
  });
});

describe("getBookingQuote", () => {
  it("dernier devis et numéros des bons", async () => {
    db.replies.push([
      [{ expires_at: "2026-12-18T12:00:00Z", accepted_at: "2026-12-17T09:00:00Z", revoked_at: null }],
      [{ kind: "bon_commande", number: "BC-2026-00001" }, { kind: "bon_reservation", number: "BR-2026-00001" }],
    ]);
    await expect(getBookingQuote(D, BK)).resolves.toEqual({
      expiresAt: new Date("2026-12-18T12:00:00Z"), acceptedAt: new Date("2026-12-17T09:00:00Z"), revoked: false,
      orderNumber: "BC-2026-00001", reservationNumber: "BR-2026-00001",
    });
  });

  it("aucun devis : null", async () => {
    db.replies.push([[], []]);
    await expect(getBookingQuote(D, BK)).resolves.toBeNull();
  });
});

describe("getPublicQuote", () => {
  it("jeton mal formé : null sans requête", async () => {
    await expect(getPublicQuote("../../etc")).resolves.toBeNull();
    await expect(getPublicQuote("court")).resolves.toBeNull();
    expect(owner).not.toHaveBeenCalled();
  });

  it("jeton inconnu : null", async () => {
    owner.mockResolvedValue([]);
    await expect(getPublicQuote(TOKEN)).resolves.toBeNull();
  });

  it("devis converti", async () => {
    owner.mockResolvedValue([{
      state: "open", booking_id: BK, company_name: "Goloire Cab", driver_phone: "+33600000001", client_name: "Mme Durand",
      pickup_address: "Gare", dropoff_address: "Aéroport", pickup_at: "2026-12-18T05:00:00Z", passengers: 3, luggage: 4,
      vehicle_category: "van", options: { child_seat: 1 }, total_cents: "8500", expires_at: "2026-12-17T19:00:00Z", accepted_at: null, reservation_number: null,
    }]);
    const q = await getPublicQuote(TOKEN);
    expect(q).toMatchObject({ state: "open", company: "Goloire Cab", driverPhone: "+33600000001", totalCents: 8500, options: { child_seat: 1 }, acceptedAt: null });
    expect(q!.pickupAt).toEqual(new Date("2026-12-18T05:00:00Z"));
  });
});

describe("acceptQuote", () => {
  it("succès : numéros des bons", async () => {
    owner.mockResolvedValue([{ booking_id: BK, order_number: "BC-2026-00001", reservation_number: "BR-2026-00001", accepted_at: "2026-12-17T09:00:00Z" }]);
    await expect(acceptQuote(TOKEN)).resolves.toEqual({ bookingId: BK, orderNumber: "BC-2026-00001", reservationNumber: "BR-2026-00001", acceptedAt: new Date("2026-12-17T09:00:00Z") });
  });

  it("« Devis plus valable » : QuoteError expired", async () => {
    owner.mockRejectedValue(Object.assign(new Error("Devis plus valable"), { code: "P0001" }));
    await expect(acceptQuote(TOKEN)).rejects.toMatchObject({ reason: "expired" });
  });

  it("devis introuvable : QuoteError not_found", async () => {
    owner.mockRejectedValue(Object.assign(new Error("Devis introuvable"), { code: "P0002" }));
    await expect(acceptQuote(TOKEN)).rejects.toMatchObject({ reason: "not_found" });
  });

  it("jeton mal formé : not_found sans requête", async () => {
    await expect(acceptQuote("x")).rejects.toMatchObject({ reason: "not_found" });
    expect(owner).not.toHaveBeenCalled();
  });
});

describe("devis aller-retour", () => {
  it("l'autre trajet, et rien sur une base sans 0123", async () => {
    owner.mockResolvedValueOnce([{ is_return: true, pickup_address: "Aéroport", dropoff_address: "Gare", pickup_at: "2026-12-20T17:00:00Z", total_cents: "6000", accepted: false, reservation_number: null }]);
    await expect(getQuoteOtherLeg(TOKEN)).resolves.toEqual({ isReturn: true, pickupAddress: "Aéroport", dropoffAddress: "Gare", pickupAt: new Date("2026-12-20T17:00:00Z"), totalCents: 6000, accepted: false, reservationNumber: null });
    owner.mockRejectedValueOnce(Object.assign(new Error(), { code: "42883" })); await expect(getQuoteOtherLeg(TOKEN)).resolves.toBeNull();
    await expect(getQuoteOtherLeg("../x")).resolves.toBeNull();
  });
  it("accepte les deux avec le total affiché ; un prix changé donne un devis plus valable", async () => {
    owner.mockRejectedValueOnce(Object.assign(new Error(), { code: "P0001" }));
    await expect(acceptQuote(TOKEN, 11000)).rejects.toMatchObject({ reason: "expired" });
    expect((owner.mock.calls[0]![0] as string[]).join("?")).toContain("app.accept_round_trip_quote("); expect(owner.mock.calls[0]!.slice(1)).toEqual([TOKEN, 11000]);
  });
});

describe("groupe", () => {
  it("lit chaque véhicule ; une base sans 0124 donne un devis simple", async () => {
    owner.mockResolvedValueOnce([{ is_return: false, position: 2, pickup_address: "A", dropoff_address: "B", pickup_at: "2027-01-05T09:00:00Z", passengers: 7, luggage: 3, options: null, total_cents: "6000", accepted: false, reservation_number: null }]);
    await expect(getQuoteGroup(TOKEN)).resolves.toMatchObject([{ isReturn: false, position: 2, passengers: 7, options: {}, totalCents: 6000, accepted: false }]);
    owner.mockRejectedValueOnce(Object.assign(new Error(), { code: "42883" })); await expect(getQuoteGroup(TOKEN)).resolves.toEqual([]);
    await expect(getQuoteGroup("../x")).resolves.toEqual([]);
  });
  it("accepte tout le groupe avec le total affiché", async () => {
    owner.mockReset().mockResolvedValueOnce([{ booking_id: "b", order_number: "BC-1", reservation_number: "BR-1", accepted_at: "2027-01-01T00:00:00Z" }]);
    await acceptQuote(TOKEN, 24500, true);
    expect((owner.mock.calls[0]![0] as string[]).join("?")).toContain("app.accept_group_quote("); expect(owner.mock.calls[0]!.slice(1)).toEqual([TOKEN, 24500]);
  });
});
