import { beforeEach, describe, expect, it, vi } from "vitest";

const driverIdOrRedirect = vi.fn();
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: () => driverIdOrRedirect() }));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const acceptOffer = vi.fn();
vi.mock("@/lib/sharing/shares", async (orig) => ({
  ...(await orig<typeof import("@/lib/sharing/shares")>()),
  acceptOffer: (...a: unknown[]) => acceptOffer(...a),
}));
const { acceptOfferAction } = await import("./actions");
const { ShareError } = await import("@/lib/sharing/shares");

const form = (shareId: string) => {
  const f = new FormData();
  f.set("shareId", shareId);
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  driverIdOrRedirect.mockResolvedValue("c1");
});

describe("acceptOfferAction", () => {
  it("réussite : redirige vers la course", async () => {
    acceptOffer.mockResolvedValue({ bookingId: "b1" });
    await expect(acceptOfferAction(null, form("s1"))).rejects.toThrow("REDIRECT:/espace/courses/b1?acceptee=1");
    expect(acceptOffer).toHaveBeenCalledWith("c1", "s1");
  });

  it.each([
    ["taken", "Un collègue a déjà pris cette course."],
    ["expired", "Cette proposition a expiré."],
    ["option", "Il te manque une option demandée pour cette course."],
  ] as const)("%s → message", async (reason, message) => {
    acceptOffer.mockRejectedValue(new ShareError(reason));
    await expect(acceptOfferAction(null, form("s1"))).resolves.toEqual({ error: message });
  });

  it("sans session : la redirection du garde passe", async () => {
    driverIdOrRedirect.mockRejectedValue(new Error("REDIRECT:/connexion"));
    await expect(acceptOfferAction(null, form("s1"))).rejects.toThrow("REDIRECT:/connexion");
    expect(acceptOffer).not.toHaveBeenCalled();
  });
});
