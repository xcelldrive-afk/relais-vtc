import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/db", () => ({ sqlOwner: vi.fn() }));
const cancel = vi.fn();
const review = vi.fn();
vi.mock("@/lib/tracking", async (orig) => ({
  ...(await orig<typeof import("@/lib/tracking")>()),
  cancelByClient: (...a: unknown[]) => cancel(...a),
  submitReview: (...a: unknown[]) => review(...a),
}));

const { cancelRideAction, reviewAction } = await import("./actions");
const { ReviewInputError, TrackingError } = await import("@/lib/tracking");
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

describe("reviewAction", () => {
  const rf = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

  it("enregistre l'avis puis recharge la page de suivi", async () => {
    review.mockResolvedValue(undefined);
    await expect(reviewAction(TOKEN, null, rf({ rating: "5", comment: "Parfait", name: "Mme D." }))).rejects.toThrow(`REDIRECT:/suivi/${TOKEN}`);
    expect(review).toHaveBeenCalledWith(TOKEN, { rating: 5, comment: "Parfait", name: "Mme D." });
  });

  it.each([
    ["rating", "Choisissez une note de 1 à 5 étoiles."],
    ["comment", "Votre commentaire est trop long (500 caractères au plus)."],
    ["name", "Le nom affiché est trop long (40 caractères au plus)."],
    ["closed", "Il n'est plus possible de donner un avis sur cette course."],
    ["already", "Vous avez déjà donné votre avis. Merci !"],
    ["not_found", "Ce lien de suivi n'est pas valable."],
  ] as const)("refus %s", async (reason, error) => {
    review.mockRejectedValueOnce(new ReviewInputError(reason));
    await expect(reviewAction(TOKEN, null, rf({ rating: "3" }))).resolves.toEqual({ error });
  });
});
