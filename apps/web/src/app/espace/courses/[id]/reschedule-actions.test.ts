import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: async () => "d1" }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const reschedule = vi.fn();
vi.mock("@/lib/bookings/reschedule", async (orig) => ({
  ...(await orig<typeof import("@/lib/bookings/reschedule")>()),
  rescheduleBooking: (...a: unknown[]) => reschedule(...a),
}));

const { rescheduleAction } = await import("./reschedule-actions");
const { RescheduleError } = await import("@/lib/bookings/reschedule");
const form = (v: string) => { const f = new FormData(); f.set("pickupAt", v); return f; };

beforeEach(() => vi.clearAllMocks());

describe("rescheduleAction", () => {
  it("enregistre et rappelle de prévenir le client", async () => {
    await expect(rescheduleAction("b1", null, form("2026-12-20T09:30"))).resolves.toEqual({
      info: "Nouvelle heure enregistrée. Préviens ton client avec « Confirmation » ci-dessous.",
    });
    expect(reschedule).toHaveBeenCalledWith("d1", "b1", "2026-12-20T09:30");
  });

  it.each([
    ["time", "Choisis une date et une heure à venir."],
    ["offer", "La course est proposée à des collègues : retire la proposition avant de changer l'heure."],
    ["started", "La course a démarré ou est close : l'heure ne change plus."],
    ["not_found", "Course introuvable."],
  ] as const)("refus %s", async (reason, error) => {
    reschedule.mockRejectedValueOnce(new RescheduleError(reason));
    await expect(rescheduleAction("b1", null, form("x"))).resolves.toEqual({ error });
  });
});
