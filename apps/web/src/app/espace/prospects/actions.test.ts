import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: async () => "d1" }));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const lib = { addProspect: vi.fn(), updateProspect: vi.fn(), markContacted: vi.fn(), deleteProspect: vi.fn() };
vi.mock("@/lib/prospects", async (orig) => ({
  ...(await orig<typeof import("@/lib/prospects")>()),
  addProspect: (...a: unknown[]) => lib.addProspect(...a),
  updateProspect: (...a: unknown[]) => lib.updateProspect(...a),
  markContacted: (...a: unknown[]) => lib.markContacted(...a),
  deleteProspect: (...a: unknown[]) => lib.deleteProspect(...a),
}));

const { addProspectAction, contactedAction, deleteProspectAction, updateProspectAction } = await import("./actions");
const { ProspectError } = await import("@/lib/prospects");
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

beforeEach(() => vi.clearAllMocks());

describe("addProspectAction", () => {
  it("ajoute puis ouvre la fiche du prospect", async () => {
    lib.addProspect.mockResolvedValue("p1");
    await expect(addProspectAction(null, fd({ name: "Hôtel", kind: "hotel", contactName: "", phone: "", email: "", notes: "" }))).rejects.toThrow(
      "REDIRECT:/espace/prospects/p1",
    );
    expect(lib.addProspect).toHaveBeenCalledWith("d1", { name: "Hôtel", kind: "hotel", contactName: "", phone: "", email: "", notes: "" });
  });
  it("message clair par champ", async () => {
    lib.addProspect.mockRejectedValue(new ProspectError("email"));
    await expect(addProspectAction(null, fd({ name: "Hôtel", kind: "hotel" }))).resolves.toEqual({ error: "Adresse e-mail illisible." });
  });
});

describe("updateProspectAction", () => {
  it("enregistre et confirme", async () => {
    lib.updateProspect.mockResolvedValue(undefined);
    await expect(updateProspectAction("p1", null, fd({ name: "Hôtel", kind: "hotel", status: "refus" }))).resolves.toEqual({ info: "Enregistré." });
    expect(lib.updateProspect).toHaveBeenCalledWith("d1", "p1", expect.objectContaining({ status: "refus" }));
  });
});

describe("contactedAction", () => {
  it("note le contact", async () => {
    lib.markContacted.mockResolvedValue({ followupsDone: 0, nextFollowupAt: new Date("2026-12-23T10:00:00Z") });
    await expect(contactedAction("p1", null, fd({}))).resolves.toEqual({ info: "Noté. Prochaine relance le 23/12." });
  });
  it("dernière relance faite", async () => {
    lib.markContacted.mockResolvedValue({ followupsDone: 2, nextFollowupAt: null });
    await expect(contactedAction("p1", null, fd({}))).resolves.toEqual({ info: "Noté. C'était la dernière relance." });
  });
  it("plus de relance possible", async () => {
    lib.markContacted.mockRejectedValue(new ProspectError("closed"));
    await expect(contactedAction("p1", null, fd({}))).resolves.toEqual({ error: "Plus de relance pour ce prospect." });
  });
});

describe("deleteProspectAction", () => {
  it("supprime puis revient à la liste", async () => {
    await expect(deleteProspectAction("p1")).rejects.toThrow("REDIRECT:/espace/prospects?supprime=1");
    expect(lib.deleteProspect).toHaveBeenCalledWith("d1", "p1");
  });
});
