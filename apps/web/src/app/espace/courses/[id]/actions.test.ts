import { beforeEach, describe, expect, it, vi } from "vitest";

const driverIdOrRedirect = vi.fn();
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: () => driverIdOrRedirect() }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn(), sqlOwner: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "apercu.vercel.app", "x-forwarded-proto": "https" }) }));
const createQuote = vi.fn();
vi.mock("@/lib/quotes/quotes", async (orig) => ({
  ...(await orig<typeof import("@/lib/quotes/quotes")>()),
  createQuote: (...a: unknown[]) => createQuote(...a),
}));

const { createQuoteAction } = await import("./actions");
const { QuoteError } = await import("@/lib/quotes/quotes");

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

describe("createQuoteAction", () => {
  it("succès : le lien est renvoyé à l'écran (jamais dans l'adresse)", async () => {
    createQuote.mockResolvedValue({ url: "https://relais.example/devis/abc", expiresAt: new Date("2026-12-18T12:00:00Z"), company: "Goloire Cab" });
    await expect(createQuoteAction(null, form({ bookingId: BK }))).resolves.toEqual({
      url: "https://relais.example/devis/abc", expiresAt: "2026-12-18T12:00:00.000Z", company: "Goloire Cab",
    });
    expect(createQuote).toHaveBeenCalledWith("d1", BK, "https://apercu.vercel.app");
  });

  it("course d'un autre ou déjà confirmée : message", async () => {
    createQuote.mockRejectedValue(new QuoteError("not_quotable"));
    await expect(createQuoteAction(null, form({ bookingId: BK }))).resolves.toEqual({
      error: "Impossible d'envoyer un devis pour cette course (déjà confirmée, passée ou pas à toi).",
    });
  });

  it("sans session : la redirection du garde passe, rien n'est créé", async () => {
    driverIdOrRedirect.mockRejectedValue(new Error("REDIRECT:/connexion"));
    await expect(createQuoteAction(null, form({ bookingId: BK }))).rejects.toThrow("REDIRECT:/connexion");
    expect(createQuote).not.toHaveBeenCalled();
  });
});
