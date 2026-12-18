import { beforeEach, describe, expect, it } from "vitest";
import { vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));

const { getReliability, getTakerReliability, reliabilityLabel, withdrawRide, WithdrawError } = await import("./reliability");

const ME = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const C = "33333333-3333-3333-3333-333333333333";
const BK = "44444444-4444-4444-4444-444444444444";
const zero = { taken: 0, completed: 0, withdrawn: 0, lateWithdrawn: 0, lateArrivals: 0 };

beforeEach(() => db.reset());

describe("reliabilityLabel", () => {
  it("aucune course prise : nouveau", () => expect(reliabilityLabel(zero)).toBe("Nouveau sur le réseau"));
  it("course prise mais pas encore faite", () =>
    expect(reliabilityLabel({ ...zero, taken: 1 })).toBe("Aucune course terminée pour des collègues pour l'instant · aucun désistement"));
  it("courses faites, aucun incident", () =>
    expect(reliabilityLabel({ ...zero, taken: 8, completed: 8 })).toBe("8 courses faites pour des collègues · aucun désistement"));
  it("singulier, désistements dont tardifs, retards", () =>
    expect(reliabilityLabel({ taken: 4, completed: 1, withdrawn: 2, lateWithdrawn: 1, lateArrivals: 1 })).toBe(
      "1 course faite pour des collègues · 2 désistements dont 1 tardif · 1 retard",
    ));
  it("désistements sans tardif, plusieurs retards", () =>
    expect(reliabilityLabel({ taken: 7, completed: 6, withdrawn: 1, lateWithdrawn: 0, lateArrivals: 2 })).toBe(
      "6 courses faites pour des collègues · 1 désistement · 2 retards",
    ));
});

describe("getReliability", () => {
  it("une seule requête pour plusieurs chauffeurs, convertit les nombres", async () => {
    db.replies.push([[{ id: B, taken: "3", completed: "1", withdrawn: "2", late_withdrawn: "1", late_arrivals: "0" }]]);
    const m = await getReliability(ME, [B, C, "pas-un-id"]);
    expect(m.get(B)).toEqual({ taken: 3, completed: 1, withdrawn: 2, lateWithdrawn: 1, lateArrivals: 0 });
    expect(m.has(C)).toBe(false);
    expect(db.calls[0]!.userId).toBe(ME);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.driver_reliability");
    expect(db.calls[0]!.queries[0]!.values).toContainEqual([B, C]);
  });
  it("liste vide : aucune requête", async () => {
    await expect(getReliability(ME, [])).resolves.toEqual(new Map());
    expect(db.calls).toHaveLength(0);
  });
});

describe("getTakerReliability", () => {
  it("fiabilité du collègue qui a pris ma course", async () => {
    db.replies.push([[{ taken: "5", completed: "5", withdrawn: "0", late_withdrawn: "0", late_arrivals: "0" }]]);
    await expect(getTakerReliability(ME, BK)).resolves.toEqual({ taken: 5, completed: 5, withdrawn: 0, lateWithdrawn: 0, lateArrivals: 0 });
    const q = db.calls[0]!.queries[0]!;
    expect(q.text).toContain("s.status = 'accepted'");
    expect(q.values).toEqual(expect.arrayContaining([BK, ME]));
  });
  it("pas de collègue : null", async () => {
    db.replies.push([[]]);
    await expect(getTakerReliability(ME, BK)).resolves.toBeNull();
  });
});

describe("withdrawRide", () => {
  it("rend la course avec le motif nettoyé, dit si c'est tardif", async () => {
    db.replies.push([[{ late: true }]]);
    await expect(withdrawRide(B, BK, "  Panne  ")).resolves.toEqual({ late: true });
    expect(db.calls[0]!.queries[0]!.text).toContain("app.withdraw_share(");
    expect(db.calls[0]!.queries[0]!.values).toEqual([BK, "Panne"]);
  });
  it("motif vide : null", async () => {
    db.replies.push([[{ late: false }]]);
    await withdrawRide(B, BK, "   ");
    expect(db.calls[0]!.queries[0]!.values).toEqual([BK, null]);
  });
  it("motif trop long : refusé sans requête", async () => {
    await expect(withdrawRide(B, BK, "x".repeat(201))).rejects.toMatchObject({ reason: "reason" });
    expect(db.calls).toHaveLength(0);
  });
  it("identifiant invalide ou course d'un autre : introuvable", async () => {
    await expect(withdrawRide(B, "x", "")).rejects.toMatchObject({ reason: "not_found" });
    db.replies.push(Object.assign(new Error("Course introuvable"), { code: "P0002" }));
    await expect(withdrawRide(B, BK, "")).rejects.toBeInstanceOf(WithdrawError);
  });
  it("course déjà commencée : fermée", async () => {
    db.replies.push(Object.assign(new Error("ne peut plus"), { code: "P0001" }));
    await expect(withdrawRide(B, BK, "")).rejects.toMatchObject({ reason: "closed" });
  });
});
