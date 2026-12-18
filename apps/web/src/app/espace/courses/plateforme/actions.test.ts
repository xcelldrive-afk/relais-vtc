import { beforeEach, describe, expect, it, vi } from "vitest";

const driverIdOrRedirect = vi.fn();
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: () => driverIdOrRedirect() }));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
vi.mock("@/lib/route", () => ({ computeRoute: vi.fn() }));
const createPlatformRide = vi.fn();
vi.mock("@/lib/bookings/platform-ride", async (orig) => ({
  ...(await orig<typeof import("@/lib/bookings/platform-ride")>()),
  createPlatformRide: (...a: unknown[]) => createPlatformRide(...a),
}));

const { createPlatformRideAction } = await import("./actions");
const { PlatformRideError } = await import("@/lib/bookings/platform-ride");

const form = (payload: string) => {
  const f = new FormData();
  f.set("payload", payload);
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  driverIdOrRedirect.mockResolvedValue("d1");
});

describe("createPlatformRideAction", () => {
  it("course enregistrée : ouvre sa fiche", async () => {
    createPlatformRide.mockResolvedValue({ bookingId: "b1", reference: "RV-1", totalCents: 4250 });
    await expect(createPlatformRideAction(null, form('{"a":1}'))).rejects.toThrow("REDIRECT:/espace/courses/b1?nouvelle=1");
    expect(createPlatformRide).toHaveBeenCalledWith("d1", { a: 1 });
  });

  it("formulaire illisible", async () => {
    await expect(createPlatformRideAction(null, form("{"))).resolves.toEqual({ error: "Vérifie le formulaire." });
    expect(createPlatformRide).not.toHaveBeenCalled();
  });

  it("champ refusé : message clair", async () => {
    createPlatformRide.mockRejectedValue(new PlatformRideError("amountCents"));
    await expect(createPlatformRideAction(null, form("{}"))).resolves.toEqual({ error: "Montant versé par la plateforme : de 1 € à 10 000 €." });
    createPlatformRide.mockRejectedValue(new PlatformRideError("platformRef"));
    await expect(createPlatformRideAction(null, form("{}"))).resolves.toEqual({ error: "Indique la référence de la réservation sur la plateforme." });
  });

  it("référence déjà enregistrée : ouvre la course existante", async () => {
    createPlatformRide.mockRejectedValue(new PlatformRideError("duplicate", "b9"));
    await expect(createPlatformRideAction(null, form("{}"))).rejects.toThrow("REDIRECT:/espace/courses/b9?deja=1");
  });
});
