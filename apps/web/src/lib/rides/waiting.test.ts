import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
const owner = vi.fn();
vi.mock("@/lib/db", () => ({ withUser: (...args: Parameters<typeof db.withUser>) => db.withUser(...args), sqlOwner: () => owner }));
const { billWaiting, getPublicWaiting, getRideWaiting, waitingRule } = await import("./waiting");
const D = "11111111-1111-4111-8111-111111111111", BK = "22222222-2222-4222-8222-222222222222";
const sqlError = (code: string) => Object.assign(new Error("base"), { code });

beforeEach(() => { db.reset(); owner.mockReset(); });

describe("attente du client", () => {
  it("sur place : l'heure de fin de l'attente gratuite, sans montant", async () => {
    db.replies.push([[{ free_min: 60, slice_cents: 1000, from_at: "2026-12-26T10:00:00Z", to_at: null, minutes: null, amount_cents: null, mine_cents: null, billed_cents: null }]]);
    expect(await getRideWaiting(D, BK)).toEqual({ sliceCents: 1000, from: new Date("2026-12-26T10:00:00Z"), freeUntil: new Date("2026-12-26T11:00:00Z"), minutes: null, amountCents: null, mineCents: null, billedCents: null });
    expect(db.calls[0]!.userId).toBe(D);
  });
  it("client à bord : montant calculé par la base ; 0 veut dire offerte, pas « sans choix »", async () => {
    db.replies.push([[{ free_min: 60, slice_cents: 1000, from_at: "2026-12-26T10:00:00Z", to_at: "2026-12-26T10:40:00Z", minutes: 40, amount_cents: 2000, mine_cents: "1577", billed_cents: 0 }]]);
    expect(await getRideWaiting(D, BK)).toMatchObject({ minutes: 40, amountCents: 2000, mineCents: 1577, billedCents: 0 });
  });
  it("course sans barème ou migration absente : rien n'est annoncé ; une panne n'est pas masquée", async () => {
    db.replies.push([[]], sqlError("42883"), sqlError("08006"));
    expect(await getRideWaiting(D, BK)).toBeNull();
    expect(await getRideWaiting(D, BK)).toBeNull();
    await expect(getRideWaiting(D, BK)).rejects.toThrow("base");
  });
  it("choix : seul oui ou non part vers la base, un refus devient un message", async () => {
    db.replies.push([[]], sqlError("42501"), sqlError("P0001"));
    await billWaiting(D, BK, true);
    expect(db.calls[0]!.queries[0]!.values).toEqual([BK, true]);
    await expect(billWaiting(D, BK, true)).rejects.toMatchObject({ reason: "not_allowed" });
    await expect(billWaiting(D, BK, true)).rejects.toMatchObject({ reason: "not_allowed" });
    await expect(billWaiting(D, "x", true)).rejects.toMatchObject({ reason: "not_found" });
  });
  it("client : la règle, et le montant seulement s'il est facturé", async () => {
    owner.mockResolvedValueOnce([{ free_min: 60, slice_cents: 1000, billed_cents: null }]).mockResolvedValueOnce([]).mockRejectedValueOnce(sqlError("42883"));
    expect(await getPublicWaiting("jeton")).toEqual({ freeMin: 60, sliceCents: 1000, billedCents: 0 });
    expect(await getPublicWaiting("jeton")).toBeNull();
    expect(await getPublicWaiting("jeton")).toBeNull();
    expect(waitingRule({ freeMin: 15, sliceCents: 1000 }).replace(/\s/g, " ")).toBe("15 min gratuites, puis 10,00 € par tranche de 15 min entamée");
  });
});
