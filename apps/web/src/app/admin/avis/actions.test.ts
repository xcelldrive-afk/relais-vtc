import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/admin-guard", () => ({ adminIdOrNotFound: async () => "adm" }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn(), NotSignedInError: class extends Error {} }));
const hide = vi.fn();
vi.mock("@/lib/admin", async (orig) => ({ ...(await orig<typeof import("@/lib/admin")>()), hideReview: (...a: unknown[]) => hide(...a) }));
const { hideReviewAction } = await import("./actions");
const { ReviewError } = await import("@/lib/admin");
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

beforeEach(() => vi.clearAllMocks());

describe("hideReviewAction", () => {
  it("masque puis revient à la liste", async () => {
    await expect(hideReviewAction(form({ id: "r1", reason: "Injure" }))).rejects.toThrow("REDIRECT:/admin/avis?fait=1");
    expect(hide).toHaveBeenCalledWith("adm", "r1", "Injure");
  });
  it("sans motif : message", async () => {
    hide.mockRejectedValueOnce(new ReviewError("note"));
    await expect(hideReviewAction(form({ id: "r1", reason: "" }))).rejects.toThrow("REDIRECT:/admin/avis?erreur=note");
  });
});
