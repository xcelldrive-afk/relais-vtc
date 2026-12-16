import { describe, expect, it, vi } from "vitest";

const requireDriverId = vi.fn();
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<typeof import("@/lib/auth")>()), requireDriverId: () => requireDriverId() }));
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => ({}) }));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
const { driverIdOrRedirect } = await import("./driver-guard");
const { NoDriverProfileError, NotSignedInError } = await import("@/lib/auth");

describe("driverIdOrRedirect", () => {
  it("renvoie l'identifiant", async () => {
    requireDriverId.mockResolvedValue("id-1");
    await expect(driverIdOrRedirect()).resolves.toBe("id-1");
  });
  it("pas connecté : /connexion", async () => {
    requireDriverId.mockRejectedValue(new NotSignedInError());
    await expect(driverIdOrRedirect()).rejects.toThrow("REDIRECT:/connexion");
  });
  it("sans fiche : /bienvenue", async () => {
    requireDriverId.mockRejectedValue(new NoDriverProfileError());
    await expect(driverIdOrRedirect()).rejects.toThrow("REDIRECT:/bienvenue");
  });
});
