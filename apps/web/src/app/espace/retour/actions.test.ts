import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: async () => "d1" }));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const send = vi.fn();
vi.mock("@/lib/feedback", async (orig) => ({ ...(await orig<typeof import("@/lib/feedback")>()), sendFeedback: (...a: unknown[]) => send(...a) }));
const { sendFeedbackAction } = await import("./actions");
const { FeedbackError } = await import("@/lib/feedback");
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

beforeEach(() => vi.clearAllMocks());

describe("sendFeedbackAction", () => {
  it("envoie puis remercie", async () => {
    await expect(sendFeedbackAction(null, form({ kind: "idee", page: "/espace", message: "Une idée" }))).rejects.toThrow("REDIRECT:/espace/retour?envoye=1");
    expect(send).toHaveBeenCalledWith("d1", { kind: "idee", page: "/espace", message: "Une idée" });
  });
  it("message trop court", async () => {
    send.mockRejectedValueOnce(new FeedbackError("message"));
    await expect(sendFeedbackAction(null, form({ message: "ok" }))).resolves.toEqual({ error: "Décris le problème ou l'idée en quelques mots (2 000 caractères au plus)." });
  });
});
