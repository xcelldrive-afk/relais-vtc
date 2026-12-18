import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));

const { addProspect, countDueFollowups, deleteProspect, listProspects, markContacted, ProspectError, sortProspects, updateProspect } = await import("./prospects");

const D = "11111111-1111-1111-1111-111111111111";
const P = "22222222-2222-2222-2222-222222222222";
const now = new Date("2026-12-18T10:00:00Z");
const row = (o: Record<string, unknown>) => ({
  id: P, name: "Hôtel Fictif", kind: "hotel", contact_name: null, phone: null, email: null, notes: null, status: "a_contacter",
  first_contact_at: null, last_contact_at: null, followups_done: 0, next_followup_at: null, created_at: "2026-12-01T10:00:00Z", ...o,
});

beforeEach(() => db.reset());

describe("listProspects", () => {
  it("lit mes prospects avec la prochaine relance", async () => {
    db.replies.push([[row({ next_followup_at: "2026-12-20T10:00:00Z", status: "contacte", followups_done: "0" })]]);
    const [p] = await listProspects(D, now);
    expect(p).toMatchObject({ id: P, name: "Hôtel Fictif", kind: "hotel", status: "contacte", followupsDone: 0, due: false });
    expect(p!.nextFollowupAt).toEqual(new Date("2026-12-20T10:00:00Z"));
    expect(db.calls[0]!.queries[0]!.text).toContain("app.prospect_list()");
  });
  it("relance due quand la date est passée", async () => {
    db.replies.push([[row({ next_followup_at: "2026-12-17T10:00:00Z", status: "contacte" })]]);
    expect((await listProspects(D, now))[0]!.due).toBe(true);
  });
});

describe("sortProspects", () => {
  it("relances dues d'abord, puis à contacter, puis les autres ; « non » et partenaires à la fin", () => {
    const base = { kind: "hotel", contactName: null, phone: null, email: null, notes: null, followupsDone: 0, firstContactAt: null, lastContactAt: null, createdAt: now };
    const list = [
      { ...base, id: "1", name: "Refus", status: "refus", nextFollowupAt: null, due: false },
      { ...base, id: "2", name: "Plus tard", status: "contacte", nextFollowupAt: new Date("2026-12-25"), due: false },
      { ...base, id: "3", name: "Nouveau", status: "a_contacter", nextFollowupAt: null, due: false },
      { ...base, id: "4", name: "Dû", status: "contacte", nextFollowupAt: new Date("2026-12-10"), due: true },
      { ...base, id: "5", name: "Partenaire", status: "partenaire", nextFollowupAt: null, due: false },
    ] as Parameters<typeof sortProspects>[0];
    expect(sortProspects(list).map((p) => p.name)).toEqual(["Dû", "Nouveau", "Plus tard", "Partenaire", "Refus"]);
  });
});

describe("addProspect", () => {
  it("valide et enregistre, champs vides en null, téléphone normalisé", async () => {
    db.replies.push([[{ id: P }]]);
    await expect(
      addProspect(D, { name: " Hôtel Fictif ", kind: "hotel", contactName: "", phone: "06 12 34 56 78", email: "Contact@Exemple.test", notes: "" }),
    ).resolves.toBe(P);
    const q = db.calls[0]!.queries[0]!;
    expect(q.text).toContain("INSERT INTO app.prospects");
    expect(q.values).toEqual([D, "Hôtel Fictif", "hotel", null, "+33612345678", "contact@exemple.test", null]);
  });
  it.each([
    [{ name: "X", kind: "hotel" }, "name"],
    [{ name: "Hôtel", kind: "casino" }, "kind"],
    [{ name: "Hôtel", kind: "hotel", email: "pas-un-mail" }, "email"],
    [{ name: "Hôtel", kind: "hotel", phone: "abc" }, "phone"],
  ])("refuse %j (%s)", async (input, field) => {
    await expect(addProspect(D, input)).rejects.toMatchObject({ field });
    expect(db.calls).toHaveLength(0);
  });
});

describe("updateProspect", () => {
  it("met à jour les champs et le statut", async () => {
    db.replies.push([[{ id: P }]]);
    await updateProspect(D, P, { name: "Hôtel Fictif", kind: "hotel", status: "refus", notes: "Ont déjà un prestataire" });
    const q = db.calls[0]!.queries[0]!;
    expect(q.text).toContain("UPDATE app.prospects");
    expect(q.values).toEqual(expect.arrayContaining(["refus", "Ont déjà un prestataire", P]));
  });
  it("statut inconnu refusé ; prospect d'un autre : introuvable", async () => {
    await expect(updateProspect(D, P, { name: "Hôtel", kind: "hotel", status: "gagné" })).rejects.toMatchObject({ field: "status" });
    db.replies.push([[]]);
    await expect(updateProspect(D, P, { name: "Hôtel", kind: "hotel", status: "contacte" })).rejects.toMatchObject({ field: "not_found" });
  });
});

describe("markContacted", () => {
  it("note le contact et renvoie la prochaine relance", async () => {
    db.replies.push([[{ status: "contacte", followups_done: 0, next_followup_at: "2026-12-23T10:00:00Z" }]]);
    await expect(markContacted(D, P)).resolves.toEqual({ followupsDone: 0, nextFollowupAt: new Date("2026-12-23T10:00:00Z") });
    expect(db.calls[0]!.queries[0]!.text).toContain("app.prospect_contacted(");
  });
  it("plus de relance possible / introuvable", async () => {
    db.replies.push(Object.assign(new Error("x"), { code: "P0001" }));
    await expect(markContacted(D, P)).rejects.toMatchObject({ field: "closed" });
    db.replies.push(Object.assign(new Error("x"), { code: "P0002" }));
    await expect(markContacted(D, P)).rejects.toBeInstanceOf(ProspectError);
    await expect(markContacted(D, "pas-un-id")).rejects.toMatchObject({ field: "not_found" });
  });
});

describe("deleteProspect", () => {
  it("supprime un de mes prospects", async () => {
    db.replies.push([[{ id: P }]]);
    await deleteProspect(D, P);
    expect(db.calls[0]!.queries[0]!.text).toContain("DELETE FROM app.prospects");
    expect(db.calls[0]!.queries[0]!.values).toEqual([P]);
  });
});

describe("countDueFollowups", () => {
  it("compte les relances dues (date passée)", async () => {
    db.replies.push([[{ n: "2" }]]);
    await expect(countDueFollowups(D)).resolves.toBe(2);
    expect(db.calls[0]!.queries[0]!.text).toContain("next_followup_at <= now()");
  });
});
