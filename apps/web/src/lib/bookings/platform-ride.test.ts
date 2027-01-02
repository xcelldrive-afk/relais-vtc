import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const computeRoute = vi.fn();
vi.mock("@/lib/route", () => ({ computeRoute: (...a: unknown[]) => computeRoute(...a) }));

const { createPlatformRide, PlatformRideError } = await import("./platform-ride");

const DRIVER = "11111111-1111-1111-1111-111111111111";
const SUB = "22222222-2222-2222-2222-222222222222";
const now = new Date("2026-12-16T13:00:00Z");
const input = {
  submissionId: SUB,
  platform: "booking_taxi",
  platformRef: " BT-4471 ",
  pickup: { label: "Aéroport Nantes Atlantique", lon: -1.6078, lat: 47.1532 },
  dropoff: { label: "Gare de Nantes", lon: -1.5426, lat: 47.2175 },
  pickupAt: "2026-12-18T06:00",
  passengers: 2,
  luggage: 2,
  vehicleCategory: "berline",
  passengerName: "John Smith",
  passengerPhone: "+44 7700 900123",
  amountCents: 4250,
  notes: "Vol BA 362",
};

beforeEach(() => {
  db.reset();
  computeRoute.mockReset().mockResolvedValue({ distanceM: 12_000, durationS: 1500, source: "estimation" });
});

describe("createPlatformRide", () => {
  it("enregistre la course au montant de la plateforme, sans client, confirmée", async () => {
    db.replies.push([[]]); // pas déjà enregistrée
    db.replies.push([[], [], [], [], [{ reference: "RV-2612-000090" }]]);
    await expect(createPlatformRide(DRIVER, input, now)).resolves.toEqual({ bookingId: SUB, reference: "RV-2612-000090", totalCents: 4250 });
    const tx = db.calls[1]!.queries;
    ["INSERT INTO app.bookings", "INSERT INTO app.booking_passengers", "INSERT INTO app.price_versions", "UPDATE app.bookings SET price_version_id", "app.set_booking_status"].forEach(
      (frag, i) => expect(tx[i]!.text).toContain(frag),
    );
    expect(tx[0]!.text).toContain("'platform'");
    expect(tx[0]!.text).not.toContain("client_id");
    expect(tx[0]!.values).toEqual(expect.arrayContaining(["booking_taxi", "BT-4471", "2026-12-18T05:00:00.000Z", "Vol BA 362"]));
    expect(tx[1]!.values).toEqual(expect.arrayContaining(["John Smith", "+447700900123"]));
    expect(tx[2]!.values).toEqual(expect.arrayContaining([4250, 12_000, 1500]));
    expect(tx.at(-1)!.text).toContain("'confirmed'");
    expect(db.calls.every((c) => c.userId === DRIVER)).toBe(true);
  });

  it("le prix vient de la plateforme : jamais de la grille du chauffeur", async () => {
    db.replies.push([[]]);
    db.replies.push([[], [], [], [], [{ reference: "R" }]]);
    await createPlatformRide(DRIVER, { ...input, amountCents: 9900 }, now);
    const breakdown = JSON.parse(db.calls[1]!.queries[2]!.values.find((v) => typeof v === "string" && v.startsWith("{")) as string);
    expect(breakdown).toEqual({ source: "platform", platform: "booking_taxi", platformRef: "BT-4471", routeSource: "estimation" });
  });

  it("conserve l’opérateur exact et le montant NET des nouveaux partenaires", async () => {
    db.replies.push([[]]);
    db.replies.push([[],[],[],[],[{reference:"RV-SIXT"}]]);
    await expect(createPlatformRide(DRIVER,{...input,platform:"sixt_ride",platformRef:"SIXT-001",amountCents:8750},now)).resolves.toMatchObject({reference:"RV-SIXT",totalCents:8750});
    expect(db.calls[1]!.queries[0]!.values).toEqual(expect.arrayContaining(["sixt_ride","SIXT-001"]));
    expect(db.calls[1]!.queries[2]!.values).toContain(8750);
  });

  it("trajet impossible à calculer : la course s'enregistre sans distance ni durée", async () => {
    computeRoute.mockRejectedValue(new Error("réseau"));
    db.replies.push([[]]);
    db.replies.push([[], [], [], [], [{ reference: "R" }]]);
    await createPlatformRide(DRIVER, input, now);
    expect(db.calls[1]!.queries[2]!.values).toEqual(expect.arrayContaining([4250, null]));
  });

  it("téléphone facultatif ; téléphone illisible refusé", async () => {
    db.replies.push([[]]);
    db.replies.push([[], [], [], [], [{ reference: "R" }]]);
    await createPlatformRide(DRIVER, { ...input, passengerPhone: "" }, now);
    expect(db.calls[1]!.queries[1]!.values).toContain(null);
    db.reset();
    db.replies.push([[]]);
    await expect(createPlatformRide(DRIVER, { ...input, passengerPhone: "abc" }, now)).rejects.toMatchObject({ field: "passengerPhone" });
  });

  it("refuse une plateforme inconnue, un montant nul, une référence vide, une heure passée", async () => {
    await expect(createPlatformRide(DRIVER, { ...input, platform: "uber" }, now)).rejects.toMatchObject({ field: "platform" });
    await expect(createPlatformRide(DRIVER, { ...input, amountCents: 0 }, now)).rejects.toMatchObject({ field: "amountCents" });
    await expect(createPlatformRide(DRIVER, { ...input, platformRef: "  " }, now)).rejects.toMatchObject({ field: "platformRef" });
    await expect(createPlatformRide(DRIVER, { ...input, pickupAt: "2026-12-16T10:00" }, now)).rejects.toMatchObject({ field: "pickupAt" });
    expect(db.calls).toHaveLength(0);
  });

  it("même envoi deux fois : renvoie la course déjà créée", async () => {
    db.replies.push([[{ id: SUB, reference: "RV-1", total_cents: "4250" }]]);
    await expect(createPlatformRide(DRIVER, input, now)).resolves.toEqual({ bookingId: SUB, reference: "RV-1", totalCents: 4250 });
    expect(db.calls).toHaveLength(1);
  });

  it("référence déjà enregistrée pour cette plateforme : erreur avec la course existante", async () => {
    db.replies.push([[]]);
    db.replies.push(Object.assign(new Error("dup"), { code: "23505", constraint: "bookings_platform_ref_once" }));
    db.replies.push([[{ id: "33333333-3333-3333-3333-333333333333" }]]);
    const err = await createPlatformRide(DRIVER, input, now).catch((e) => e);
    expect(err).toBeInstanceOf(PlatformRideError);
    expect(err).toMatchObject({ field: "duplicate", existingId: "33333333-3333-3333-3333-333333333333" });
    expect(db.calls[2]!.queries[0]!.values).toEqual(expect.arrayContaining(["booking_taxi", "BT-4471"]));
  });
});
