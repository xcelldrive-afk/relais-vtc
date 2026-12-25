import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
const owner = vi.fn();
vi.mock("@/lib/db", () => ({ withUser: (...args: Parameters<typeof db.withUser>) => db.withUser(...args), sqlOwner: () => owner }));
const { getNoShowTerms, getPublicNoShowBp } = await import("./no-show");
const D = "11111111-1111-4111-8111-111111111111", BK = "22222222-2222-4222-8222-222222222222";
const sqlError = (code: string) => Object.assign(new Error("base"), { code });

beforeEach(() => { db.reset(); owner.mockReset(); });

describe("client absent", () => {
  it("collègue : sa part, sans le montant du client", async () => {
    db.replies.push([[{ bp: 7500, mine_cents: "4117", due_cents: null }]]);
    expect(await getNoShowTerms(D, BK)).toEqual({ bp: 7500, mineCents: 4117, dueCents: null });
    expect(db.calls[0]!.userId).toBe(D);
  });
  it("course sans règle, ou migration absente : rien n'est annoncé", async () => {
    db.replies.push([[]]);
    expect(await getNoShowTerms(D, BK)).toBeNull();
    db.replies.push(sqlError("42883"));
    expect(await getNoShowTerms(D, BK)).toBeNull();
    owner.mockResolvedValueOnce([{ bp: null }]).mockRejectedValueOnce(sqlError("42883"));
    expect(await getPublicNoShowBp("jeton")).toBeNull();
    expect(await getPublicNoShowBp("jeton")).toBeNull();
  });
  it("client : le taux de sa course ; une panne n'est pas masquée", async () => {
    owner.mockResolvedValueOnce([{ bp: 7500 }]).mockRejectedValueOnce(sqlError("08006"));
    expect(await getPublicNoShowBp("jeton")).toBe(7500);
    await expect(getPublicNoShowBp("jeton")).rejects.toThrow("base");
  });
});
