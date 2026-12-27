import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { nextPickup, parseTemplateKind, rideTemplate } = await import("./template");

const D = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const now = new Date("2026-12-17T22:00:00Z"); // jeudi 17/12, 23:00 à Paris

describe("parseTemplateKind", () => {
  it.each([["retour", "return"], ["refaire", "again"], ["autre", null], [undefined, null]])("%s", (v, k) => expect(parseTemplateKind(v)).toBe(k));
});

describe("nextPickup", () => {
  it("retour : aller + 3 h, en heure de Paris", () => {
    expect(nextPickup("return", new Date("2026-12-19T22:00:00Z"), now)).toBe("2026-12-20T02:00");
  });

  it("retour d'un aller passé : demain à la même heure + 3 h, jamais dans le passé", () => {
    expect(nextPickup("return", new Date("2026-12-10T08:00:00Z"), now)).toBe("2026-12-18T12:00");
  });

  it("refaire : même jour de la semaine et même heure, la semaine suivante", () => {
    expect(nextPickup("again", new Date("2026-12-19T22:00:00Z"), now)).toBe("2026-12-26T23:00");
  });

  it("refaire une course ancienne : première semaine au moins 2 h dans le futur", () => {
    // mardi 1er décembre 07:30 → mardi 22 décembre 07:30
    expect(nextPickup("again", new Date("2026-12-01T06:30:00Z"), now)).toBe("2026-12-22T07:30");
  });

  it("refaire : l'heure de Paris reste la même au changement d'heure", () => {
    // samedi 21 mars 2026 08:00 (UTC+1) → samedi 28 mars 08:00 (passage à l'heure d'été le 29)… puis 4 avril 08:00 (UTC+2)
    expect(nextPickup("again", new Date("2026-03-21T07:00:00Z"), new Date("2026-03-30T00:00:00Z"))).toBe("2026-04-04T08:00");
  });
});

const row = {
  owner_driver_id: D, pickup_at: "2026-12-19T22:00:00Z",
  pickup_address: "Gare 44600 Saint-Nazaire", pickup_lon: -2.21, pickup_lat: 47.29,
  dropoff_address: "Nantes Atlantique Aéroport", dropoff_lon: -1.61, dropoff_lat: 47.15,
  passengers: 2, luggage: 3, vehicle_category: "van", client_id: "c1", client_name: "Mme Fictive", client_rides: "4", partner_id: "p1",
};

describe("rideTemplate", () => {
  beforeEach(() => db.reset());

  it("identifiant invalide : null sans requête", async () => {
    await expect(rideTemplate(D, "x", "again", {}, now)).resolves.toBeNull();
    expect(db.calls).toHaveLength(0);
  });

  it("course d'un autre chauffeur (ou inconnue) : null", async () => {
    db.replies.push([[], []]);
    await expect(rideTemplate(D, B, "again", {}, now)).resolves.toBeNull();
    db.replies.push([[{ ...row, owner_driver_id: "autre" }], []]);
    await expect(rideTemplate(D, B, "again", {}, now)).resolves.toBeNull();
  });

  it("refaire : mêmes adresses, client, partenaire, options encore proposées", async () => {
    db.replies.push([[row], [{ kind: "baby_seat", quantity: 1 }, { kind: "pet", quantity: 1 }]]);
    const t = await rideTemplate(D, B, "again", { baby_seat: 1000 }, now);
    expect(t).toEqual({
      kind: "again",
      pickup: { label: "Gare 44600 Saint-Nazaire", lon: -2.21, lat: 47.29, kind: "address" },
      dropoff: { label: "Nantes Atlantique Aéroport", lon: -1.61, lat: 47.15, kind: "address" },
      pickupAt: "2026-12-26T23:00",
      passengers: 2, luggage: 3, vehicleCategory: "van",
      options: { baby_seat: 1 }, missing: ["pet"],
      client: { id: "c1", fullName: "Mme Fictive", rideCount: 4 },
      partnerId: "p1",
    });
    expect(db.calls[0]!.queries[0]!.values).toContain(B);
  });

  it("retour : adresses inversées, sans client ni partenaire s'il n'y en a pas", async () => {
    db.replies.push([[{ ...row, client_id: null, client_name: null, client_rides: null, partner_id: null }], []]);
    const t = await rideTemplate(D, B, "return", {}, now);
    expect(t).toMatchObject({
      kind: "return",
      pickup: { label: "Nantes Atlantique Aéroport" }, dropoff: { label: "Gare 44600 Saint-Nazaire" },
      pickupAt: "2026-12-20T02:00", client: null, partnerId: null, options: {}, missing: [],
    });
  });
});
