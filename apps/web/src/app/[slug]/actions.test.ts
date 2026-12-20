import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ sqlOwner: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }) }));
const lib = { estimatePublicRide: vi.fn(), submitPublicRequest: vi.fn() };
vi.mock("@/lib/public-booking", async (orig) => ({
  ...(await orig<typeof import("@/lib/public-booking")>()),
  estimatePublicRide: (...a: unknown[]) => lib.estimatePublicRide(...a),
  submitPublicRequest: (...a: unknown[]) => lib.submitPublicRequest(...a),
}));

const { estimateAction, submitRequestAction } = await import("./actions");
const { PublicBookingError } = await import("@/lib/public-booking");

const ride = { pickup: { label: "Gare", lon: -1.5, lat: 47.2 }, dropoff: { label: "Aéroport", lon: -1.6, lat: 47.1 }, pickupAt: "2026-12-18T06:00", passengers: 1, luggage: 0, options: {} };
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

beforeEach(() => vi.clearAllMocks());

describe("estimateAction", () => {
  it("prix fixe", async () => {
    lib.estimatePublicRide.mockResolvedValue({ totalCents: 3239, lines: [], distanceM: 1, durationS: 1, routeSource: "google" });
    await expect(estimateAction("goloire-cab", ride)).resolves.toEqual({ totalCents: 3239, lines: [], routeSource: "google" });
  });

  it("chauffeur absent à cette date : message au vouvoiement", async () => {
    lib.estimatePublicRide.mockRejectedValue(new PublicBookingError("unavailable"));
    await expect(estimateAction("goloire-cab", ride)).resolves.toEqual({ error: "Le chauffeur n'est pas disponible à cette date. Choisissez une autre date ou un autre chauffeur." });
  });

  it("prise en charge trop proche : message au vouvoiement", async () => {
    lib.estimatePublicRide.mockRejectedValue(new PublicBookingError("pickupAt"));
    await expect(estimateAction("goloire-cab", ride)).resolves.toEqual({ error: "Choisissez une date et une heure au moins une heure à l'avance." });
  });
});

describe("estimateAction : limite par visiteur", () => {
  it("au-delà de 30 calculs en 10 minutes : message, plus d'appel au calcul d'itinéraire", async () => {
    lib.estimatePublicRide.mockResolvedValue({ totalCents: 1, lines: [], distanceM: 1, durationS: 1, routeSource: "google" });
    for (let i = 0; i < 30; i++) await estimateAction("goloire-cab", ride);
    const calls = lib.estimatePublicRide.mock.calls.length;
    await expect(estimateAction("goloire-cab", ride)).resolves.toEqual({ error: "Trop de calculs en peu de temps. Réessayez dans quelques minutes." });
    expect(lib.estimatePublicRide.mock.calls.length).toBe(calls);
  });
});

describe("submitRequestAction", () => {
  const requestId = "9ee5df4f-2ac0-41fb-8a4c-9b444c0bbab3";
  it("succès : page de confirmation avec la référence", async () => {
    lib.submitPublicRequest.mockResolvedValue({ reference: "RV-2612-000020", trackingToken: "AbCdEfGhIjKlMnOpQrStUv_-" });
    await expect(submitRequestAction(null, form({ slug: "goloire-cab", ride: JSON.stringify(ride), requestId, clientName: "Mme Durand", phone: "0600000009", partnerCode: "ab12cd34", channel: "qr" }))).resolves.toEqual({
      confirmationHref: "/goloire-cab/merci?ref=RV-2612-000020&suivi=AbCdEfGhIjKlMnOpQrStUv_-",
    });
    expect(lib.submitPublicRequest).toHaveBeenCalledWith("goloire-cab", expect.objectContaining({ requestId, clientName: "Mme Durand", phone: "0600000009", pickupAt: "2026-12-18T06:00", partnerCode: "ab12cd34", channel: "qr" }));
  });

  it("robot : message neutre, rien n'est créé", async () => {
    lib.submitPublicRequest.mockRejectedValue(new PublicBookingError("bot"));
    await expect(submitRequestAction(null, form({ slug: "goloire-cab", ride: JSON.stringify(ride), requestId }))).resolves.toEqual({
      error: "La demande n'a pas pu être envoyée. Patientez quelques secondes et réessayez.",
    });
  });

  it("trajet illisible : message, aucun appel", async () => {
    await expect(submitRequestAction(null, form({ slug: "goloire-cab", ride: "{oups" }))).resolves.toEqual({ error: "Indiquez le départ et l'arrivée." });
    expect(lib.submitPublicRequest).not.toHaveBeenCalled();
  });
});
