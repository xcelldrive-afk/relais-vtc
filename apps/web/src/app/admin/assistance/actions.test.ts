import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/admin-guard", () => ({ adminIdOrNotFound: async () => "adm" }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const lib = { addCompany: vi.fn(), createMission: vi.fn(), markMissionPaid: vi.fn() };
vi.mock("@/lib/assistance", async (orig) => ({
  ...(await orig<typeof import("@/lib/assistance")>()),
  addCompany: (...a: unknown[]) => lib.addCompany(...a),
  createMission: (...a: unknown[]) => lib.createMission(...a),
  markMissionPaid: (...a: unknown[]) => lib.markMissionPaid(...a),
}));
const { addCompanyAction, createMissionAction, markPaidAction } = await import("./actions");
const { AssistanceError } = await import("@/lib/assistance");
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

beforeEach(() => vi.clearAllMocks());

describe("addCompanyAction", () => {
  it("ajoute puis revient à la page", async () => {
    await expect(addCompanyAction(null, form({ name: "Assisteur", paymentDays: "45", marginPct: "15" }))).rejects.toThrow("REDIRECT:/admin/assistance?ajoute=1");
    expect(lib.addCompany).toHaveBeenCalledWith("adm", expect.objectContaining({ name: "Assisteur", paymentDays: "45", marginPct: "15" }));
  });
  it("erreurs lisibles", async () => {
    lib.addCompany.mockRejectedValueOnce(new AssistanceError("duplicate"));
    await expect(addCompanyAction(null, form({ name: "Assisteur" }))).resolves.toEqual({ error: "Cet assisteur existe déjà." });
    lib.addCompany.mockRejectedValueOnce(new AssistanceError("marginPct"));
    await expect(addCompanyAction(null, form({ name: "Assisteur" }))).resolves.toEqual({ error: "Marge : de 5 à 20 %." });
  });
});

describe("createMissionAction", () => {
  it("crée la mission puis ouvre sa fiche pour la faire ou la partager", async () => {
    lib.createMission.mockResolvedValue({ bookingId: "b1", reference: "RV-1" });
    await expect(createMissionAction(null, form({ payload: '{"a":1}' }))).rejects.toThrow("REDIRECT:/espace/courses/b1?mission=1");
    expect(lib.createMission).toHaveBeenCalledWith("adm", { a: 1 });
  });
  it("dossier déjà saisi", async () => {
    lib.createMission.mockRejectedValueOnce(new AssistanceError("duplicate"));
    await expect(createMissionAction(null, form({ payload: "{}" }))).resolves.toEqual({ error: "Ce dossier est déjà saisi pour cet assisteur." });
  });
  it("pas de compte chauffeur vérifié", async () => {
    lib.createMission.mockRejectedValueOnce(new AssistanceError("not_driver"));
    await expect(createMissionAction(null, form({ payload: "{}" }))).resolves.toEqual({ error: "Ton compte chauffeur doit être vérifié pour détenir les missions." });
  });
  it("formulaire illisible", async () => {
    await expect(createMissionAction(null, form({ payload: "{" }))).resolves.toEqual({ error: "Vérifie le formulaire." });
  });
});

describe("markPaidAction", () => {
  it("note le paiement", async () => {
    await expect(markPaidAction(form({ id: "b1", paidOn: "2026-12-17" }))).rejects.toThrow("REDIRECT:/admin/assistance?paye=1");
    expect(lib.markMissionPaid).toHaveBeenCalledWith("adm", "b1", "2026-12-17");
  });
  it("refus : code dans l'adresse", async () => {
    lib.markMissionPaid.mockRejectedValueOnce(new AssistanceError("paidOn"));
    await expect(markPaidAction(form({ id: "b1", paidOn: "2030-01-01" }))).rejects.toThrow("REDIRECT:/admin/assistance?erreur=paidOn");
  });
});
