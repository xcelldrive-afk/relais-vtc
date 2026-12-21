import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...args: Parameters<typeof db.withUser>) => db.withUser(...args) }));
const { checkOfferAgenda } = await import("./offer-agenda");
const driver = "11111111-1111-1111-1111-111111111111";
const offer = { shareId: "offre-1", pickupAt: new Date("2026-12-21T09:00:00Z") };
const row = { starts_at: "2026-12-21T09:35:00Z", ends_at: "2026-12-21T10:00:00Z" };

beforeEach(() => db.reset());

describe("contrôle de l'agenda d'un chauffeur avant de prendre une offre", () => {
  it("lit les fenêtres du seul chauffeur connecté, en un aller-retour, sans lire les noms ou les notes", async () => {
    db.replies.push([[row], []]);
    const result = await checkOfferAgenda(driver, [offer, { shareId: "offre-2", pickupAt: new Date("2026-12-21T11:00:00Z") }]);
    expect(result).toEqual(new Map([["offre-1", "absence"], ["offre-2", null]]));
    expect(db.calls).toHaveLength(1);
    expect(db.calls[0]?.userId).toBe(driver);
    const [absences, bookings] = db.calls[0]!.queries;
    expect(absences!.values).toContain(driver);
    expect(bookings!.values).toContain(driver);
    expect(absences!.text).not.toContain("label");
    expect(bookings!.text).not.toMatch(/client|address|notes/i);
    expect(bookings!.text).toContain("COALESCE(b.assigned_driver_id, b.owner_driver_id)");
  });

  it("affiche un conflit pour une course déjà engagée", async () => {
    db.replies.push([[], [row]]);
    expect((await checkOfferAgenda(driver, [offer])).get(offer.shareId)).toBe("course");
  });

  it("n'annonce pas un créneau libre si l'interrogation échoue ou atteint son plafond", async () => {
    db.replies.push(new Error("base indisponible"), [[], Array.from({ length: 301 }, () => row)]);
    expect((await checkOfferAgenda(driver, [offer])).get(offer.shareId)).toBe("inconnu");
    expect((await checkOfferAgenda(driver, [offer])).get(offer.shareId)).toBe("inconnu");
  });

  it("ne lit rien sans horaire vérifiable", async () => {
    const bad = { ...offer, pickupAt: new Date(NaN) };
    expect((await checkOfferAgenda(driver, [bad])).get(offer.shareId)).toBe("inconnu");
    expect(db.calls).toHaveLength(0);
  });
});
