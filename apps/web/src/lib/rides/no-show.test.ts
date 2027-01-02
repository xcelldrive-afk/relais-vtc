import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
const owner = vi.fn();
vi.mock("@/lib/db", () => ({ withUser: (...args: Parameters<typeof db.withUser>) => db.withUser(...args), sqlOwner: () => owner }));
const { getNoShowFrom, getNoShowTerms, getPublicNoShowBp, getPublicNoShowWait } = await import("./no-show");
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
  it("délai d'attente : lu en base, ou l'heure du rendez-vous sans la migration 0087", async () => {
    const pickup = new Date("2026-12-26T10:00:00Z");
    db.replies.push([[{ from_at: "2026-12-26T11:00:00Z", wait_min: 60 }]]);
    expect(await getNoShowFrom(D, BK, pickup)).toEqual({ at: new Date("2026-12-26T11:00:00Z"), waitMin: 60 });
    db.replies.push([[{ from_at: "2026-12-26T13:00:00Z", wait_min: 60, delay_until: "2026-12-26T12:00:00Z" }]]);
    expect(await getNoShowFrom(D, BK, pickup)).toEqual({ at: new Date("2026-12-26T13:00:00Z"), waitMin: 60, delayUntil: new Date("2026-12-26T12:00:00Z") });
    db.replies.push(sqlError("42883"));
    expect(await getNoShowFrom(D, BK, pickup)).toEqual({ at: pickup, waitMin: 0 });
    owner.mockResolvedValueOnce([{ wait: 45 }]).mockRejectedValueOnce(sqlError("42883"));
    expect(await getPublicNoShowWait("jeton")).toBe(45);
    expect(await getPublicNoShowWait("jeton")).toBe(0);
  });
});
