import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: async () => "d1" }));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/push", () => ({ schedulePush: vi.fn() }));
const share = vi.fn();
vi.mock("@/lib/bookings/groups", () => ({ shareGroup: (...a: unknown[]) => share(...a) }));
const { shareGroupAction } = await import("./group-action");
const send = (commission: string) => { const f = new FormData(); f.set("bookingId", "b1"); f.set("commission", commission); return shareGroupAction(null, f); };
beforeEach(() => share.mockReset().mockResolvedValue(3));

describe("shareGroupAction", () => {
  it("taux choisi : transmis en points, puis retour à la fiche", async () => { await expect(send("10")).rejects.toThrow("REDIRECT:/espace/courses/b1?partagees=3"); expect(share).toHaveBeenCalledWith("d1", "b1", 1000); });
  it.each(["", "4", "21", "10.5", "0x5", "-5"])("taux refusé : %j", async (c) => { await expect(send(c)).resolves.toEqual({ error: "Choisis ta commission." }); expect(share).not.toHaveBeenCalled(); });
  it("rien à proposer, ou refus de la base : une phrase claire", async () => {
    share.mockResolvedValueOnce(0); await expect(send("10")).resolves.toMatchObject({ error: expect.stringContaining("déjà proposées") });
    share.mockRejectedValueOnce(Object.assign(new Error("Réservé aux chauffeurs vérifiés"), { code: "42501" })); await expect(send("10")).resolves.toMatchObject({ error: expect.stringContaining("vérifiée par XCELL") });
    share.mockRejectedValueOnce(Object.assign(new Error("Course introuvable"), { code: "42501" })); await expect(send("10")).resolves.toEqual({ error: "Groupe introuvable." });
  });
});
