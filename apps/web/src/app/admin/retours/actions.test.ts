import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/admin-guard", () => ({ adminIdOrNotFound: async () => "adm" }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const handle = vi.fn();
vi.mock("@/lib/feedback", async (orig) => ({ ...(await orig<typeof import("@/lib/feedback")>()), handleFeedback: (...a: unknown[]) => handle(...a) }));
const { handleFeedbackAction } = await import("./actions");
const { FeedbackError } = await import("@/lib/feedback");
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

beforeEach(() => vi.clearAllMocks());

describe("handleFeedbackAction", () => {
  it("traite puis revient à la liste", async () => {
    await expect(handleFeedbackAction(form({ id: "f1", answer: "Corrigé" }))).rejects.toThrow("REDIRECT:/admin/retours?fait=1");
    expect(handle).toHaveBeenCalledWith("adm", "f1", "Corrigé");
  });
  it("réponse trop longue", async () => {
    handle.mockRejectedValueOnce(new FeedbackError("answer"));
    await expect(handleFeedbackAction(form({ id: "f1", answer: "x" }))).rejects.toThrow("REDIRECT:/admin/retours?erreur=answer");
  });
});
