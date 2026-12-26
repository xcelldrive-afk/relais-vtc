import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
const owner = vi.fn();
vi.mock("@/lib/db", () => ({ withUser: (...args: Parameters<typeof db.withUser>) => db.withUser(...args), sqlOwner: () => owner }));
const { getPublicDelay, reportDelay, reportDelayByClient } = await import("./delay");
const D = "11111111-1111-4111-8111-111111111111", BK = "22222222-2222-4222-8222-222222222222", TOKEN = "abcdefghijklmnopqrstuvwx";
const sqlError = (code: string) => Object.assign(new Error("base"), { code });

beforeEach(() => { db.reset(); owner.mockReset(); });

describe("retard annoncé", () => {
  it("chauffeur : heure de Paris convertie, sous sa session", async () => {
    await reportDelay(D, BK, "2026-12-26T14:30");
    expect(db.calls[0]!.userId).toBe(D);
    expect(db.calls[0]!.queries[0]!.values).toEqual([BK, "2026-12-26T13:30:00.000Z"]);
  });
  it.each([["22023", "time"], ["P0002", "not_found"], ["P0001", "closed"]])("refus de la base %s → %s", async (code, reason) => {
    db.replies.push(sqlError(code));
    await expect(reportDelay(D, BK, "2026-12-26T14:30")).rejects.toMatchObject({ reason });
  });
  it("heure ou lien mal formés : aucune requête", async () => {
    await expect(reportDelay(D, BK, "demain")).rejects.toMatchObject({ reason: "time" });
    await expect(reportDelayByClient("court", "2026-12-26T14:30")).rejects.toMatchObject({ reason: "not_found" });
    expect(db.calls).toHaveLength(0);
    expect(owner).not.toHaveBeenCalled();
  });
  it("client : trois annonces au plus", async () => {
    owner.mockRejectedValueOnce(sqlError("P0088"));
    await expect(reportDelayByClient(TOKEN, "2026-12-26T14:30")).rejects.toMatchObject({ reason: "limit" });
  });
  it("lecture : retard, aucun retard, ou migration absente", async () => {
    owner.mockResolvedValueOnce([{ until: "2026-12-26T13:30:00Z" }]).mockResolvedValueOnce([{ until: null }]).mockRejectedValueOnce(sqlError("42883"));
    expect(await getPublicDelay(TOKEN)).toEqual({ available: true, until: new Date("2026-12-26T13:30:00Z") });
    expect(await getPublicDelay(TOKEN)).toEqual({ available: true, until: null });
    expect(await getPublicDelay(TOKEN)).toEqual({ available: false, until: null });
  });
});
