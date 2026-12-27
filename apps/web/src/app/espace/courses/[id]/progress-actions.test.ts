import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
const driverIdOrRedirect = vi.fn();
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: () => driverIdOrRedirect() }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const lib = { advanceRide: vi.fn(), takeRideMyself: vi.fn(), cancelRide: vi.fn() };
vi.mock("@/lib/rides/progress", async (orig) => ({
  ...(await orig<typeof import("@/lib/rides/progress")>()),
  advanceRide: (...a: unknown[]) => lib.advanceRide(...a),
  takeRideMyself: (...a: unknown[]) => lib.takeRideMyself(...a),
  cancelRide: (...a: unknown[]) => lib.cancelRide(...a),
}));

const billWaiting = vi.fn();
vi.mock("@/lib/rides/waiting", () => ({ billWaiting: (...a: unknown[]) => billWaiting(...a) }));

const { advanceDrivingAction, advanceRideAction, billWaitingAction, cancelRideAction, takeRideAction } = await import("./progress-actions");
const { RideError } = await import("@/lib/rides/progress");

const BK = "22222222-2222-2222-2222-222222222222";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  driverIdOrRedirect.mockResolvedValue("d1");
});

describe("advanceRideAction", () => {
  it("succès : retour sur la fiche, à jour", async () => {
    await expect(advanceRideAction(form({ bookingId: BK, step: "en_route" }))).rejects.toThrow(`REDIRECT:/espace/courses/${BK}`);
    expect(lib.advanceRide).toHaveBeenCalledWith("d1", BK, "en_route");
  });

  it("étape refusée : la fiche affiche la raison", async () => {
    lib.advanceRide.mockRejectedValue(new RideError("not_allowed"));
    await expect(advanceRideAction(form({ bookingId: BK, step: "completed" }))).rejects.toThrow(`REDIRECT:/espace/courses/${BK}?suivi=not_allowed`);
  });

  it("identifiant invalide : retour à la liste (jamais une adresse fabriquée)", async () => {
    lib.advanceRide.mockRejectedValue(new RideError("not_found"));
    await expect(advanceRideAction(form({ bookingId: "//evil.example", step: "en_route" }))).rejects.toThrow("REDIRECT:/espace/courses");
  });
});

describe("takeRideAction", () => {
  it("offre en cours : la fiche l'explique", async () => {
    lib.takeRideMyself.mockRejectedValue(new RideError("share_open"));
    await expect(takeRideAction(form({ bookingId: BK }))).rejects.toThrow(`REDIRECT:/espace/courses/${BK}?suivi=share_open`);
  });
});

describe("cancelRideAction", () => {
  it("succès : la fiche confirme l'annulation", async () => {
    await expect(cancelRideAction(form({ bookingId: BK }))).rejects.toThrow(`REDIRECT:/espace/courses/${BK}?suivi=annulee`);
    expect(lib.cancelRide).toHaveBeenCalledWith("d1", BK);
  });
});

describe("advanceDrivingAction", () => {
  it("reste en conduite entre les étapes, ouvre la fiche à la fin", async () => {
    lib.advanceRide.mockResolvedValue(undefined);
    await expect(advanceDrivingAction(form({ bookingId: BK, step: "arrived" }))).rejects.toThrow("REDIRECT:/espace/conduite");
    await expect(advanceDrivingAction(form({ bookingId: BK, step: "completed" }))).rejects.toThrow(`REDIRECT:/espace/courses/${BK}`);
  });
  it("étape refusée : raison affichée sur l'écran de conduite", async () => {
    lib.advanceRide.mockRejectedValue(new RideError("not_allowed"));
    await expect(advanceDrivingAction(form({ bookingId: BK, step: "completed" }))).rejects.toThrow("REDIRECT:/espace/conduite?suivi=not_allowed");
  });
});

describe("billWaitingAction", () => {
  it("revient sur l'écran d'où vient le choix ; tout sauf « oui » veut dire offrir", async () => {
    await expect(billWaitingAction(form({ bookingId: BK, bill: "oui", from: "fiche" }))).rejects.toThrow(`REDIRECT:/espace/courses/${BK}`);
    await expect(billWaitingAction(form({ bookingId: BK, bill: "peut-être", from: "conduite" }))).rejects.toThrow("REDIRECT:/espace/conduite");
    expect(billWaiting.mock.calls).toEqual([["d1", BK, true], ["d1", BK, false]]);
  });

  it("refus : la raison s'affiche sur les deux écrans", async () => {
    billWaiting.mockRejectedValue(new RideError("not_allowed"));
    await expect(billWaitingAction(form({ bookingId: BK, bill: "oui", from: "fiche" }))).rejects.toThrow(`REDIRECT:/espace/courses/${BK}?suivi=not_allowed`);
    await expect(billWaitingAction(form({ bookingId: BK, bill: "oui", from: "conduite" }))).rejects.toThrow("REDIRECT:/espace/conduite?suivi=not_allowed");
  });
});
