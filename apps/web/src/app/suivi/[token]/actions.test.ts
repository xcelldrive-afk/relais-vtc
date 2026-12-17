import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/db", () => ({ sqlOwner: vi.fn() }));
const cancel = vi.fn();
vi.mock("@/lib/tracking", async (orig) => ({
  ...(await orig<typeof import("@/lib/tracking")>()),
  cancelByClient: (...a: unknown[]) => cancel(...a),
}));

const { cancelRideAction } = await import("./actions");
const { TrackingError } = await import("@/lib/tracking");
const TOKEN = "AbCdEfGhIjKlMnOpQrStUv_-";
const form = (confirm: string) => { const f = new FormData(); f.set("confirm", confirm); return f; };

beforeEach(() => vi.clearAllMocks());

describe("cancelRideAction", () => {
  it("case non cochée : message, rien n'est annulé", async () => {
    await expect(cancelRideAction(TOKEN, null, form(""))).resolves.toEqual({ error: "Cochez la case pour confirmer l'annulation." });
    expect(cancel).not.toHaveBeenCalled();
  });

  it("annule puis recharge la page de suivi", async () => {
    cancel.mockResolvedValue("RV-1");
    await expect(cancelRideAction(TOKEN, null, form("oui"))).rejects.toThrow(`REDIRECT:/suivi/${TOKEN}`);
    expect(cancel).toHaveBeenCalledWith(TOKEN);
  });

  it("trop tard : message au vouvoiement, avec le conseil d'appeler", async () => {
    cancel.mockRejectedValue(new TrackingError("too_late"));
    await expect(cancelRideAction(TOKEN, null, form("oui"))).resolves.toEqual({
      error: "L'annulation en ligne n'est plus possible. Appelez directement votre chauffeur.",
    });
  });

  it("lien inconnu : message", async () => {
    cancel.mockRejectedValue(new TrackingError("not_found"));
    await expect(cancelRideAction(TOKEN, null, form("oui"))).resolves.toEqual({ error: "Ce lien de suivi n'est pas valable." });
  });
});
