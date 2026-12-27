import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: async () => "d1" }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn(), sqlOwner: vi.fn() }));
const setPortal = vi.fn();
vi.mock("@/lib/partner-portal", () => ({ setPortal: (...a: unknown[]) => setPortal(...a) }));

const { portalAction } = await import("./actions");
const form = (open: string) => { const f = new FormData(); f.set("open", open); return f; };

beforeEach(() => vi.clearAllMocks());

describe("portalAction", () => {
  it("ouvre (ou renouvelle) l'espace : message", async () => {
    setPortal.mockResolvedValue("AbCdEfGhIjKlMnOpQrStUv_-");
    await expect(portalAction("p1", null, form("1"))).resolves.toEqual({ info: "Nouveau lien créé. L'ancien lien ne marche plus." });
    expect(setPortal).toHaveBeenCalledWith("d1", "p1", true);
  });

  it("ferme l'espace : message", async () => {
    setPortal.mockResolvedValue(null);
    await expect(portalAction("p1", null, form("0"))).resolves.toEqual({ info: "Accès fermé. Le lien ne marche plus." });
    expect(setPortal).toHaveBeenCalledWith("d1", "p1", false);
  });

  it("ouverture impossible (partenaire introuvable) : erreur", async () => {
    setPortal.mockResolvedValue(null);
    await expect(portalAction("p1", null, form("1"))).resolves.toEqual({ error: "Ce partenaire est introuvable." });
  });
});
