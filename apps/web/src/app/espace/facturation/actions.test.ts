import { beforeEach, describe, expect, it, vi } from "vitest";

const driverIdOrRedirect = vi.fn();
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: () => driverIdOrRedirect() }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const saveBilling = vi.fn();
vi.mock("@/lib/drivers/billing", async (orig) => ({ ...(await orig<typeof import("@/lib/drivers/billing")>()), saveBilling: (...a: unknown[]) => saveBilling(...a) }));

const { saveBillingAction } = await import("./actions");
const { BillingInputError } = await import("@/lib/drivers/billing");

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  driverIdOrRedirect.mockResolvedValue("d1");
});

describe("saveBillingAction", () => {
  it("succès : message", async () => {
    await expect(saveBillingAction(null, form({ address: "1 rue de Test", vatRegime: "franchise" }))).resolves.toEqual({ info: "Informations de facturation enregistrées." });
    expect(saveBilling).toHaveBeenCalledWith("d1", expect.objectContaining({ address: "1 rue de Test", vatRegime: "franchise" }));
  });

  it("application complète : le véhicule n'est jamais envoyé, même ajouté au formulaire", async () => {
    vi.stubEnv("RELAIS_PILOT", "1");
    await saveBillingAction(null, form({ address: "1 rue de Test", vatRegime: "franchise", plate: "ZZ-999-ZZ" }));
    vi.unstubAllEnvs();
    expect(saveBilling.mock.calls[0]![1]).not.toHaveProperty("plate");
  });

  it("SIRET invalide : message clair", async () => {
    saveBilling.mockRejectedValue(new BillingInputError("siret"));
    await expect(saveBillingAction(null, form({}))).resolves.toEqual({ error: "SIRET : 14 chiffres, sans lettres." });
  });
});
