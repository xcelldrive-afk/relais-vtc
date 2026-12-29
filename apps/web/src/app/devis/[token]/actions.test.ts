import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
vi.mock("@/lib/db", () => ({ withUser: vi.fn(), sqlOwner: vi.fn() }));
const acceptQuote = vi.fn();
vi.mock("@/lib/quotes/quotes", async (orig) => ({
  ...(await orig<typeof import("@/lib/quotes/quotes")>()),
  acceptQuote: (...a: unknown[]) => acceptQuote(...a),
}));

const { acceptQuoteAction } = await import("./actions");
const { QuoteError } = await import("@/lib/quotes/quotes");

const TOKEN = "abcdefghijklmnopqrstuvwxyz012-_A";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

beforeEach(() => vi.clearAllMocks());

describe("acceptQuoteAction", () => {
  it("jeton mal formé : introuvable, aucun appel", async () => {
    await expect(acceptQuoteAction(form({ token: "../x" }))).rejects.toThrow("NOT_FOUND");
    expect(acceptQuote).not.toHaveBeenCalled();
  });

  it("succès : retour sur la page du devis, qui affiche la confirmation", async () => {
    acceptQuote.mockResolvedValue({ bookingId: "b1", orderNumber: "BC-2026-00001", reservationNumber: "BR-2026-00001", acceptedAt: new Date() });
    await expect(acceptQuoteAction(form({ token: TOKEN }))).rejects.toThrow(`REDIRECT:/devis/${TOKEN}`);
    expect(acceptQuote).toHaveBeenCalledWith(TOKEN);
  });

  it("aller-retour : accepté au prix affiché ; prix illisible, rien n'est accepté", async () => {
    acceptQuote.mockResolvedValue({});
    await expect(acceptQuoteAction(form({ token: TOKEN, allerRetour: "11000" }))).rejects.toThrow(`REDIRECT:/devis/${TOKEN}`);
    expect(acceptQuote).toHaveBeenCalledWith(TOKEN, 11000);
    await expect(acceptQuoteAction(form({ token: TOKEN, allerRetour: "12,5" }))).rejects.toThrow(`REDIRECT:/devis/${TOKEN}`);
    expect(acceptQuote).toHaveBeenCalledTimes(1);
  });

  it("groupe : tout est accepté au prix affiché", async () => {
    acceptQuote.mockResolvedValue({});
    await expect(acceptQuoteAction(form({ token: TOKEN, groupe: "24500" }))).rejects.toThrow(`REDIRECT:/devis/${TOKEN}`);
    expect(acceptQuote).toHaveBeenCalledWith(TOKEN, 24500, true);
  });

  it("deux clics : même résultat, même page", async () => {
    acceptQuote.mockResolvedValue({ bookingId: "b1", orderNumber: "BC-2026-00001", reservationNumber: "BR-2026-00001", acceptedAt: new Date() });
    await expect(acceptQuoteAction(form({ token: TOKEN }))).rejects.toThrow(`REDIRECT:/devis/${TOKEN}`);
    await expect(acceptQuoteAction(form({ token: TOKEN }))).rejects.toThrow(`REDIRECT:/devis/${TOKEN}`);
  });

  it("devis plus valable : retour sur la page, qui l'affiche comme tel", async () => {
    acceptQuote.mockRejectedValue(new QuoteError("expired"));
    await expect(acceptQuoteAction(form({ token: TOKEN }))).rejects.toThrow(`REDIRECT:/devis/${TOKEN}`);
  });

  it("devis inconnu : introuvable", async () => {
    acceptQuote.mockRejectedValue(new QuoteError("not_found"));
    await expect(acceptQuoteAction(form({ token: TOKEN }))).rejects.toThrow("NOT_FOUND");
  });
});
