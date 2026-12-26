import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const s = await import("./shares");

const A = "11111111-1111-1111-1111-111111111111";
const C = "33333333-3333-3333-3333-333333333333";
const BK = "22222222-2222-2222-2222-222222222222";
const now = new Date("2026-12-16T12:00:00Z");
const inDays = (d: number) => new Date(now.getTime() + d * 86_400_000).toISOString();
const reason = (e: unknown) => (e as InstanceType<typeof s.ShareError>).reason;
const texts = () => db.calls.flatMap((c) => c.queries.map((q) => q.text));
const booking = (over: Record<string, unknown> = {}) => ({ status: "confirmed", source: "own", pickup_at: inDays(3), owner_driver_id: A, live: 0, ...over });

beforeEach(() => db.reset());
afterEach(() => vi.unstubAllEnvs());

describe("montants et expiration", () => {
  it("70 € à 15 % : 54,95 € pour le collègue", () => expect(s.netForColleague(7000, 1500)).toBe(5495));
  it("course dans 3 jours : expire 24 h après l'envoi", () =>
    expect(s.offerExpiry(new Date(inDays(3)), now)?.toISOString()).toBe(new Date(now.getTime() + 86_400_000).toISOString()));
  it("course dans 5 h : expire 1 h avant la prise en charge", () =>
    expect(s.offerExpiry(new Date(now.getTime() + 5 * 3600_000), now)?.toISOString()).toBe(new Date(now.getTime() + 4 * 3600_000).toISOString()));
  it("course dans 30 min : pas de partage", () => expect(s.offerExpiry(new Date(now.getTime() + 30 * 60_000), now)).toBeNull());
});

describe("shareBooking", () => {
  it("pilote : partage sans commission explicitement choisie", async () => {
    vi.stubEnv("RELAIS_PILOT", "1");
    db.replies.push([[{ status: "verified" }], [booking()]]);
    db.replies.push([[]]);
    const r = await s.shareBooking(A, { bookingId: BK, toDriverId: null, commissionBp: 0 }, now);
    expect(db.calls[1]!.queries[0]!.values).toEqual([r.shareId, BK, A, null, 0, new Date(now.getTime() + 86_400_000).toISOString()]);
    expect(s.netForColleague(7000, 0)).toBe(6526);
  });
  it("hors pilote : la commission zéro reste désactivée", async () => {
    vi.stubEnv("RELAIS_PILOT", "0");
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
    expect(reason(await s.shareBooking(A, { bookingId: BK, toDriverId: null, commissionBp: 0 }, now).catch((x: unknown) => x))).toBe("commission");
    expect(db.calls).toHaveLength(0);
  });
  it.each([-100, 100, 400, 2001])("refuse la commission %s", async commissionBp => {
    vi.stubEnv("RELAIS_PILOT", "1");
    expect(reason(await s.shareBooking(A, { bookingId: BK, toDriverId: null, commissionBp }, now).catch((x: unknown) => x))).toBe("commission");
    expect(db.calls).toHaveLength(0);
  });
  it("chauffeur non vérifié : not_verified, sans insertion", async () => {
    db.replies.push([[{ status: "pending" }], [booking()]]);
    const e = await s.shareBooking(A, { bookingId: BK, toDriverId: null, commissionBp: 1000 }, now).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(s.ShareError);
    expect(reason(e)).toBe("not_verified");
    expect(texts().some((t) => t.includes("INSERT"))).toBe(false);
  });

  it("commission de 25 % : commission, sans requête", async () => {
    const e = await s.shareBooking(A, { bookingId: BK, toDriverId: null, commissionBp: 2500 }, now).catch((x: unknown) => x);
    expect(reason(e)).toBe("commission");
    expect(db.calls).toHaveLength(0);
  });

  it("course reçue d'un collègue : not_shareable", async () => {
    db.replies.push([[{ status: "verified" }], [booking({ source: "share" })]]);
    expect(reason(await s.shareBooking(A, { bookingId: BK, toDriverId: null, commissionBp: 1000 }, now).catch((x: unknown) => x))).toBe("not_shareable");
  });

  it("course déjà proposée : not_shareable", async () => {
    db.replies.push([[{ status: "verified" }], [booking({ live: 1 })]]);
    expect(reason(await s.shareBooking(A, { bookingId: BK, toDriverId: null, commissionBp: 1000 }, now).catch((x: unknown) => x))).toBe("not_shareable");
  });

  it("course dans 30 min : too_late", async () => {
    db.replies.push([[{ status: "verified" }], [booking({ pickup_at: new Date(now.getTime() + 30 * 60_000).toISOString() })]]);
    expect(reason(await s.shareBooking(A, { bookingId: BK, toDriverId: null, commissionBp: 1000 }, now).catch((x: unknown) => x))).toBe("too_late");
  });

  it("partage au réseau : destinataire nul, expiration calculée", async () => {
    db.replies.push([[{ status: "verified" }], [booking()]]);
    db.replies.push([[]]);
    const r = await s.shareBooking(A, { bookingId: BK, toDriverId: null, commissionBp: 1500 }, now);
    const insert = db.calls[1]!.queries[0]!;
    expect(insert.text).toContain("INSERT INTO app.shares");
    expect(insert.values).toEqual([r.shareId, BK, A, null, 1500, new Date(now.getTime() + 86_400_000).toISOString()]);
  });

  it("refus de la base (offre déjà ouverte) : not_shareable", async () => {
    db.replies.push([[{ status: "verified" }], [booking()]]);
    db.replies.push(Object.assign(new Error("duplicate"), { code: "23505", constraint: "shares_one_live_per_booking" }));
    expect(reason(await s.shareBooking(A, { bookingId: BK, toDriverId: C, commissionBp: 1000 }, now).catch((x: unknown) => x))).toBe("not_shareable");
  });

  it.each([
    ["Collègue sans assez de places", "colleague_seats"],
    ["Collègue sans l'option demandée", "colleague_option"],
  ])("collègue choisi inadapté : « %s » → %s", async (message, expected) => {
    db.replies.push([[{ status: "verified" }], [booking()]]);
    db.replies.push(Object.assign(new Error(message), { code: "P0001" }));
    expect(reason(await s.shareBooking(A, { bookingId: BK, toDriverId: C, commissionBp: 1000 }, now).catch((x: unknown) => x))).toBe(expected);
  });
});

describe("acceptOffer", () => {
  it.each([
    ["Offre expirée", "expired"],
    ["Offre indisponible", "taken"],
    ["Option non proposée", "option"],
    ["Pas assez de places", "seats"],
    ["Réservé aux chauffeurs vérifiés", "not_verified"],
    ["Cette offre ne vous est pas destinée", "not_found"],
  ])("« %s » → %s", async (message, expected) => {
    db.replies.push(Object.assign(new Error(message), { code: "P0001" }));
    expect(reason(await s.acceptOffer(C, BK).catch((x: unknown) => x))).toBe(expected);
  });

  it("réussite : renvoie la course", async () => {
    db.replies.push([[{ booking_id: BK }]]);
    await expect(s.acceptOffer(C, BK)).resolves.toEqual({ bookingId: BK });
  });
});

describe("listMyOffers", () => {
  it("calcule le net et n'expose pas le prix client", async () => {
    db.replies.push([[{
      share_id: "s1", booking_id: BK, pickup_at: inDays(2), pickup_address: "Gare", dropoff_address: "Aéroport", passengers: 2, luggage: 1,
      vehicle_category: "berline", options: { child_seat: 1 }, total_cents: "7000", commission_bp: 1500, expires_at: inDays(1), from_company: "Test A", targeted: false,
    }]]);
    const [o] = await s.listMyOffers(C);
    expect(o!.netCents).toBe(5495);
    expect(Object.keys(o!)).not.toContain("totalCents");
    expect(o!.options).toEqual({ child_seat: 1 });
  });
});

describe("findColleagues", () => {
  it("1 caractère : rien, sans requête", async () => {
    await expect(s.findColleagues(A, "t")).resolves.toEqual([]);
    expect(db.calls).toHaveLength(0);
  });
});

describe("recentColleagues", () => {
  it("collègues avec qui le chauffeur a déjà fait affaire, nombre de courses", async () => {
    db.replies.push([[{ id: "c9", display_name: "Wassim", company_name: "Wmn-VTC", city: "Nantes", rides: "3", last_at: "2026-12-17T10:00:00Z" }]]);
    await expect(s.recentColleagues(A)).resolves.toEqual([{ id: "c9", displayName: "Wassim", companyName: "Wmn-VTC", city: "Nantes", rides: 3 }]);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.recent_colleagues()");
  });
});
