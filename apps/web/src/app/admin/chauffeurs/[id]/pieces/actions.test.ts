import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/admin-guard", () => ({ adminIdOrNotFound: async () => "adm" }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn(), NotSignedInError: class extends Error {} }));
const review = vi.fn();
vi.mock("@/lib/admin", async (orig) => ({ ...(await orig<typeof import("@/lib/admin")>()), reviewDocument: (...a: unknown[]) => review(...a) }));

const { reviewDocumentAction } = await import("./actions");
const { ReviewError } = await import("@/lib/admin");
const D = "22222222-2222-2222-2222-222222222222";
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

beforeEach(() => vi.clearAllMocks());

describe("reviewDocumentAction", () => {
  it("valide puis revient à la page des pièces", async () => {
    await expect(reviewDocumentAction(D, form({ docId: "doc1", decision: "valider", note: "" }))).rejects.toThrow(`REDIRECT:/admin/chauffeurs/${D}/pieces?fait=valide`);
    expect(review).toHaveBeenCalledWith("adm", "doc1", true, "");
  });

  it("refuse avec motif", async () => {
    await expect(reviewDocumentAction(D, form({ docId: "doc1", decision: "refuser", note: "Illisible" }))).rejects.toThrow(`REDIRECT:/admin/chauffeurs/${D}/pieces?fait=refuse`);
    expect(review).toHaveBeenCalledWith("adm", "doc1", false, "Illisible");
  });

  it("refus sans motif : message d'erreur", async () => {
    review.mockRejectedValueOnce(new ReviewError("note"));
    await expect(reviewDocumentAction(D, form({ docId: "doc1", decision: "refuser", note: "" }))).rejects.toThrow(`REDIRECT:/admin/chauffeurs/${D}/pieces?erreur=note`);
  });
});
