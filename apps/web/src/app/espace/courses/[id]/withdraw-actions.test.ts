import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: async () => "d2" }));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const withdraw = vi.fn();
vi.mock("@/lib/sharing/reliability", async (orig) => ({
  ...(await orig<typeof import("@/lib/sharing/reliability")>()),
  withdrawRide: (...a: unknown[]) => withdraw(...a),
}));

const { withdrawAction } = await import("./withdraw-actions");
const { WithdrawError } = await import("@/lib/sharing/reliability");
const form = (reason: string, confirm = "oui") => {
  const f = new FormData();
  f.set("reason", reason);
  f.set("confirm", confirm);
  return f;
};

beforeEach(() => vi.clearAllMocks());

describe("withdrawAction", () => {
  it("course rendue : retour à Mes courses avec un message", async () => {
    withdraw.mockResolvedValue({ late: false });
    await expect(withdrawAction("b1", null, form("Panne"))).rejects.toThrow("REDIRECT:/espace/courses?rendue=1");
    expect(withdraw).toHaveBeenCalledWith("d2", "b1", "Panne");
  });

  it("désistement tardif : message adapté", async () => {
    withdraw.mockResolvedValue({ late: true });
    await expect(withdrawAction("b1", null, form(""))).rejects.toThrow("REDIRECT:/espace/courses?rendue=tardive");
  });

  it("sans confirmation : rien n'est fait", async () => {
    await expect(withdrawAction("b1", null, form("Panne", ""))).resolves.toEqual({ error: "Coche la case pour confirmer." });
    expect(withdraw).not.toHaveBeenCalled();
  });

  it.each([
    ["closed", "Tu es parti ou l'heure est passée : appelle directement le chauffeur qui t'a confié la course."],
    ["reason", "Motif : 200 caractères au plus."],
    ["not_found", "Course introuvable."],
  ] as const)("refus %s", async (reason, message) => {
    withdraw.mockRejectedValue(new WithdrawError(reason));
    await expect(withdrawAction("b1", null, form(""))).resolves.toEqual({ error: message });
  });
});
