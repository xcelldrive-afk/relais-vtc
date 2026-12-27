import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { rescheduleBooking, RescheduleError } = await import("./reschedule");

const D = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const now = new Date("2026-12-18T09:00:00Z");

beforeEach(() => db.reset());

describe("rescheduleBooking", () => {
  it("heure de Paris convertie ; la base fait les contrôles", async () => {
    db.replies.push([[{ id: B }]]);
    await rescheduleBooking(D, B, "2026-12-20T09:30", now);
    expect(db.calls[0]!.queries[0]!.values).toEqual(["2026-12-20T08:30:00.000Z", B]);
  });

  it.each(["", "20/12/2026 09:30", "2026-12-18T09:30"])("heure invalide ou passée %j : refus sans requête", async (v) => {
    await expect(rescheduleBooking(D, B, v, now)).rejects.toMatchObject({ reason: "time" });
    expect(db.calls).toHaveLength(0);
  });

  it("course introuvable ou pas au chauffeur : not_found", async () => {
    db.replies.push([[]]);
    await expect(rescheduleBooking(D, B, "2026-12-20T09:30", now)).rejects.toMatchObject({ reason: "not_found" });
    await expect(rescheduleBooking(D, "x", "2026-12-20T09:30", now)).rejects.toBeInstanceOf(RescheduleError);
  });

  it("proposition ouverte : offer ; course démarrée : started", async () => {
    db.replies.push(Object.assign(new Error("Proposition en cours : retire-la avant de changer l'heure"), { code: "P0001" }));
    await expect(rescheduleBooking(D, B, "2026-12-20T09:30", now)).rejects.toMatchObject({ reason: "offer" });
    db.replies.push(Object.assign(new Error("Course démarrée ou close : l'heure ne change plus"), { code: "P0001" }));
    await expect(rescheduleBooking(D, B, "2026-12-20T09:30", now)).rejects.toMatchObject({ reason: "started" });
  });
});
