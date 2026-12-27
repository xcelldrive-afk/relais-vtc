import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
const driverIdOrRedirect = vi.fn();
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: () => driverIdOrRedirect() }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const lib = { confirmRequest: vi.fn(), cancelRide: vi.fn() };
vi.mock("@/lib/rides/progress", async (orig) => ({
  ...(await orig<typeof import("@/lib/rides/progress")>()),
  confirmRequest: (...a: unknown[]) => lib.confirmRequest(...a),
  cancelRide: (...a: unknown[]) => lib.cancelRide(...a),
}));

const { confirmRequestAction, refuseRequestAction } = await import("./request-actions");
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

describe("demande d'un client", () => {
  it("confirmer : la fiche propose de prévenir le client", async () => {
    await expect(confirmRequestAction(form({ bookingId: BK }))).rejects.toThrow(`REDIRECT:/espace/courses/${BK}?suivi=confirmee`);
    expect(lib.confirmRequest).toHaveBeenCalledWith("d1", BK);
  });

  it("refuser : course annulée", async () => {
    await expect(refuseRequestAction(form({ bookingId: BK }))).rejects.toThrow(`REDIRECT:/espace/courses/${BK}?suivi=refusee`);
    expect(lib.cancelRide).toHaveBeenCalledWith("d1", BK);
  });

  it("déjà traitée : la fiche le dit", async () => {
    lib.confirmRequest.mockRejectedValue(new RideError("not_allowed"));
    await expect(confirmRequestAction(form({ bookingId: BK }))).rejects.toThrow(`REDIRECT:/espace/courses/${BK}?suivi=not_allowed`);
  });
});
