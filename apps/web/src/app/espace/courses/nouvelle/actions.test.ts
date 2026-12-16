import { beforeEach, describe, expect, it, vi } from "vitest";

const driverIdOrRedirect = vi.fn();
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: () => driverIdOrRedirect() }));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
vi.mock("@/lib/drivers/tariffs", () => ({ getDriverPricing: vi.fn() }));
const priceRide = vi.fn();
vi.mock("@/lib/bookings/price", async (orig) => ({ ...(await orig<typeof import("@/lib/bookings/price")>()), priceRide: (...a: unknown[]) => priceRide(...a) }));
const createBooking = vi.fn();
vi.mock("@/lib/bookings/create-booking", async (orig) => ({
  ...(await orig<typeof import("@/lib/bookings/create-booking")>()),
  createBooking: (...a: unknown[]) => createBooking(...a),
}));

const { createBookingAction, estimateAction } = await import("./actions");
const { NoTariffError } = await import("@/lib/bookings/price");
const { BookingInputError } = await import("@/lib/bookings/create-booking");
const { OptionUnavailableError } = await import("@relais/shared");

const from = { lon: -1.5426, lat: 47.2175 };
const to = { lon: -1.6078, lat: 47.1532 };
const payloadForm = (p: unknown) => {
  const f = new FormData();
  f.set("payload", JSON.stringify(p));
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  driverIdOrRedirect.mockResolvedValue("d1");
});

describe("estimateAction", () => {
  it("sans grille : message", async () => {
    priceRide.mockRejectedValue(new NoTariffError());
    await expect(estimateAction({ from, to, options: {} })).resolves.toEqual({ error: "Renseigne d'abord tes tarifs." });
  });

  it("renvoie total, lignes et trajet", async () => {
    priceRide.mockResolvedValue({
      route: { distanceM: 25000, durationS: 1800, source: "google" },
      quote: { totalCents: 5800, rideCents: 5800, optionsCents: 0, minimumApplied: false, lines: [{ label: "Prise en charge", cents: 800 }] },
    });
    await expect(estimateAction({ from, to, options: {} })).resolves.toEqual({
      totalCents: 5800,
      lines: [{ label: "Prise en charge", cents: 800 }],
      distanceM: 25000,
      durationS: 1800,
      routeSource: "google",
    });
  });

  it("option non proposée : message avec son nom", async () => {
    priceRide.mockRejectedValue(new OptionUnavailableError("booster"));
    await expect(estimateAction({ from, to, options: { booster: 1 } })).resolves.toEqual({ error: "Tu ne proposes pas : Rehausseur." });
  });

  it("adresse hors de France : message, sans calcul", async () => {
    await expect(estimateAction({ from: { lon: 13.4, lat: 52.5 }, to, options: {} })).resolves.toEqual({ error: "Adresse hors de France." });
    expect(priceRide).not.toHaveBeenCalled();
  });
});

describe("createBookingAction", () => {
  it("réussite : redirige vers la course", async () => {
    createBooking.mockResolvedValue({ bookingId: "b1", reference: "RV-1", totalCents: 5800 });
    await expect(createBookingAction(null, payloadForm({ any: 1 }))).rejects.toThrow("REDIRECT:/espace/courses/b1?nouvelle=1");
    expect(createBooking).toHaveBeenCalledWith("d1", { any: 1 });
  });

  it("heure passée : message", async () => {
    createBooking.mockRejectedValue(new BookingInputError("pickupAt"));
    await expect(createBookingAction(null, payloadForm({}))).resolves.toEqual({ error: "Cette heure est déjà passée." });
  });

  it("formulaire illisible : message", async () => {
    const f = new FormData();
    f.set("payload", "{pas du json");
    await expect(createBookingAction(null, f)).resolves.toEqual({ error: "Vérifie le formulaire." });
  });

  it("sans session : la redirection du garde passe", async () => {
    driverIdOrRedirect.mockRejectedValue(new Error("REDIRECT:/connexion"));
    await expect(createBookingAction(null, payloadForm({}))).rejects.toThrow("REDIRECT:/connexion");
    expect(createBooking).not.toHaveBeenCalled();
  });
});
