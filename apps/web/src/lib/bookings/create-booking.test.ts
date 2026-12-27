import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const priceRide = vi.fn();
vi.mock("@/lib/bookings/price", async (orig) => ({
  ...(await orig<typeof import("@/lib/bookings/price")>()),
  priceRide: (...a: unknown[]) => priceRide(...a),
}));
vi.mock("@/lib/drivers/tariffs", () => ({ getDriverPricing: vi.fn() }));

const { BookingInputError, createBooking } = await import("./create-booking");
const { NoTariffError } = await import("@/lib/bookings/price");
const { OptionUnavailableError } = await import("@relais/shared");

const DRIVER = "11111111-1111-1111-1111-111111111111";
const SUB = "22222222-2222-2222-2222-222222222222";
const now = new Date("2026-12-16T13:00:00Z");
const input = {
  submissionId: SUB,
  pickup: { label: "Gare de Nantes", lon: -1.5426, lat: 47.2175 },
  dropoff: { label: "Aéroport Nantes Atlantique", lon: -1.6078, lat: 47.1532 },
  pickupAt: "2026-12-18T06:00",
  passengers: 2,
  luggage: 3,
  vehicleCategory: "berline",
  options: { child_seat: 1 },
  client: { fullName: "Sophie Leroy", phone: "06 12 34 56 78" },
};
const priced = {
  route: { distanceM: 25_000, durationS: 1800, source: "google" },
  quote: { totalCents: 5800, rideCents: 5800, optionsCents: 0, minimumApplied: false, lines: [{ label: "Prise en charge", cents: 800 }] },
};
const texts = () => db.calls.flatMap((c) => c.queries.map((q) => q.text));

beforeEach(() => {
  db.reset();
  priceRide.mockReset().mockResolvedValue(priced);
});

describe("createBooking", () => {
  it("course complète : requêtes dans l'ordre, confirmée, total du serveur", async () => {
    db.replies.push([[]]); // pas de course existante
    db.replies.push([[], [], [], [], [], [], [{ reference: "RV-2612-000001" }]]);
    await expect(createBooking(DRIVER, input, now)).resolves.toEqual({ bookingId: SUB, reference: "RV-2612-000001", totalCents: 5800 });
    const tx = db.calls[1]!.queries.map((q) => q.text);
    const order = ["INSERT INTO app.clients", "INSERT INTO app.bookings", "INSERT INTO app.booking_passengers", "INSERT INTO app.booking_options", "INSERT INTO app.price_versions", "UPDATE app.bookings SET price_version_id", "app.set_booking_status"];
    order.forEach((frag, i) => expect(tx[i]).toContain(frag));
    expect(db.calls[1]!.queries[1]!.values).toContain("2026-12-18T05:00:00.000Z");
    expect(db.calls[1]!.queries[0]!.values).toContain("+33612345678");
    expect(db.calls.every((c) => c.userId === DRIVER)).toBe(true);
  });

  it("mode devis : la course reste au statut « devis », pas confirmée", async () => {
    db.replies.push([[]]);
    db.replies.push([[], [], [], [], [], [], [{ reference: "R" }]]);
    await createBooking(DRIVER, { ...input, mode: "quote" }, now);
    const last = db.calls[1]!.queries.at(-1)!.text;
    expect(last).toContain("'quoted'");
    expect(last).not.toContain("'confirmed'");
  });

  it("par défaut : course confirmée", async () => {
    db.replies.push([[]]);
    db.replies.push([[], [], [], [], [], [], [{ reference: "R" }]]);
    await createBooking(DRIVER, input, now);
    expect(db.calls[1]!.queries.at(-1)!.text).toContain("'confirmed'");
  });

  it("passager par défaut : nom du client", async () => {
    db.replies.push([[]]);
    db.replies.push([[], [], [], [], [], [], [{ reference: "R" }]]);
    await createBooking(DRIVER, input, now);
    expect(db.calls[1]!.queries[2]!.values).toContain("Sophie Leroy");
  });

  it("client existant : vérifié dans le fichier du chauffeur", async () => {
    db.replies.push([[]]);
    db.replies.push([[{ id: "33333333-3333-3333-3333-333333333333", full_name: "Client connu", phone: "+33600000000" }]]);
    db.replies.push([[], [], [], [], [], [{ reference: "R" }]]);
    await createBooking(DRIVER, { ...input, client: { id: "33333333-3333-3333-3333-333333333333" } }, now);
    expect(texts().some((t) => t.includes("INSERT INTO app.clients"))).toBe(false);
  });

  it("client d'un autre chauffeur (invisible) : BookingInputError client, rien d'écrit", async () => {
    db.replies.push([[]]);
    db.replies.push([[]]);
    const err = await createBooking(DRIVER, { ...input, client: { id: "33333333-3333-3333-3333-333333333333" } }, now).catch((e: unknown) => e);
    expect((err as InstanceType<typeof BookingInputError>).field).toBe("client");
    expect(texts().some((t) => t.includes("INSERT"))).toBe(false);
  });

  it("heure passée : BookingInputError pickupAt, aucune écriture", async () => {
    const err = await createBooking(DRIVER, { ...input, pickupAt: "2026-12-16T13:30" }, now).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BookingInputError);
    expect((err as InstanceType<typeof BookingInputError>).field).toBe("pickupAt");
    expect(texts().some((t) => t.includes("INSERT"))).toBe(false);
  });

  it("grille absente : NoTariffError remonte", async () => {
    db.replies.push([[]]);
    priceRide.mockRejectedValue(new NoTariffError());
    await expect(createBooking(DRIVER, input, now)).rejects.toBeInstanceOf(NoTariffError);
  });

  it("option non proposée : BookingInputError options", async () => {
    db.replies.push([[]]);
    priceRide.mockRejectedValue(new OptionUnavailableError("booster"));
    const err = await createBooking(DRIVER, { ...input, options: { booster: 1 } }, now).catch((e: unknown) => e);
    expect((err as InstanceType<typeof BookingInputError>).field).toBe("options");
  });

  it("second envoi : course existante renvoyée, aucune écriture", async () => {
    db.replies.push([[{ id: SUB, reference: "RV-1", total_cents: "5800" }]]);
    await expect(createBooking(DRIVER, input, now)).resolves.toEqual({ bookingId: SUB, reference: "RV-1", totalCents: 5800 });
    expect(priceRide).not.toHaveBeenCalled();
    expect(db.calls).toHaveLength(1);
  });

  it("deux envois simultanés : le second renvoie la course créée par le premier", async () => {
    db.replies.push([[]]);
    db.replies.push(Object.assign(new Error("duplicate key"), { code: "23505", constraint: "bookings_pkey" }));
    db.replies.push([[{ id: SUB, reference: "RV-1", total_cents: "5800" }]]);
    await expect(createBooking(DRIVER, input, now)).resolves.toEqual({ bookingId: SUB, reference: "RV-1", totalCents: 5800 });
  });

  it("un prix envoyé par le navigateur est ignoré", async () => {
    db.replies.push([[]]);
    db.replies.push([[], [], [], [], [], [], [{ reference: "R" }]]);
    const r = await createBooking(DRIVER, { ...input, price: 1, totalCents: 1 }, now);
    expect(r.totalCents).toBe(5800);
  });

  it("notes de 600 caractères : BookingInputError notes", async () => {
    const err = await createBooking(DRIVER, { ...input, notes: "a".repeat(600) }, now).catch((e: unknown) => e);
    expect((err as InstanceType<typeof BookingInputError>).field).toBe("notes");
  });

  it("refus de la base sur le client : BookingInputError client", async () => {
    db.replies.push([[]]);
    db.replies.push(Object.assign(new Error("Client d'un autre chauffeur"), { code: "42501" }));
    const err = await createBooking(DRIVER, input, now).catch((e: unknown) => e);
    expect((err as InstanceType<typeof BookingInputError>).field).toBe("client");
  });

  it("partenaire choisi : transmis à l'INSERT (la base vérifie et fige la commission) ; absent : null", async () => {
    const P = "33333333-3333-3333-3333-333333333333";
    db.replies.push([[]]);
    db.replies.push([[], [], [], [], [], [], [{ reference: "RV-1" }]]);
    await createBooking(DRIVER, { ...input, partnerId: P }, now);
    expect(db.calls[1]!.queries[1]!.text).toContain("partner_id");
    expect(db.calls[1]!.queries[1]!.values).toContain(P);
    db.reset();
    db.replies.push([[]]);
    db.replies.push([[], [], [], [], [], [], [{ reference: "RV-2" }]]);
    await createBooking(DRIVER, input, now);
    expect(db.calls[1]!.queries[1]!.values.at(-1)).toBeNull();
  });

  it("partenaire refusé par la base (autre chauffeur, désactivé) : BookingInputError partner", async () => {
    db.replies.push([[]]);
    db.replies.push(Object.assign(new Error("Partenaire d'un autre chauffeur ou désactivé"), { code: "42501" }));
    await expect(createBooking(DRIVER, { ...input, partnerId: "33333333-3333-3333-3333-333333333333" }, now)).rejects.toMatchObject({ field: "partner" });
  });

  it("partenaire mal formé : BookingInputError partner, aucune écriture", async () => {
    await expect(createBooking(DRIVER, { ...input, partnerId: "pas-un-id" }, now)).rejects.toMatchObject({ field: "partner" });
    expect(db.calls).toHaveLength(0);
  });
});
