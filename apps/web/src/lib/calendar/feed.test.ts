import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
const owner = { calls: [] as { text: string; values: unknown[] }[], rows: [] as unknown[] };
vi.mock("@/lib/db", () => ({
  withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a),
  sqlOwner: () => async (strings: TemplateStringsArray, ...values: unknown[]) => {
    owner.calls.push({ text: strings.join("?"), values });
    return owner.rows;
  },
}));
const { createFeed, getFeedRides, getFeedState, revokeFeed } = await import("./feed");

const D = "11111111-1111-1111-1111-111111111111";
const TOKEN = "A".repeat(40) + "-_z";

beforeEach(() => {
  db.reset();
  owner.calls.length = 0;
  owner.rows = [];
});

describe("getFeedRides", () => {
  it.each(["", "court", "A".repeat(44), "A".repeat(42) + "/", "A".repeat(42) + "%"])("jeton mal formé %j : null sans requête", async (t) => {
    expect(await getFeedRides(t)).toBeNull();
    expect(owner.calls).toHaveLength(0);
  });

  it("jeton inconnu (aucune ligne et aucun lien) : null", async () => {
    owner.rows = [{ feed: false, id: null }];
    expect(await getFeedRides(TOKEN)).toBeNull();
    expect(owner.calls[0]!.values.length).toBeGreaterThan(0);
    expect(owner.calls[0]!.values.every((v) => v === TOKEN)).toBe(true);
  });

  it("convertit les lignes ; le lien existe mais sans course : liste vide", async () => {
    owner.rows = [{ feed: true, id: null }];
    expect(await getFeedRides(TOKEN)).toEqual([]);
    owner.rows = [{
      feed: true, id: "b1", reference: "RV-1", pickup_at: "2026-12-18T07:30:00Z", duration_s: 1800, pickup_address: "A",
      dropoff_address: "B", status: "confirmed", client_name: null, driven_by_me: true,
    }];
    expect(await getFeedRides(TOKEN)).toEqual([{
      id: "b1", reference: "RV-1", pickupAt: new Date("2026-12-18T07:30:00Z"), durationS: 1800, pickupAddress: "A",
      dropoffAddress: "B", status: "confirmed", clientName: null, drivenByMe: true,
    }]);
  });
});

describe("lien du chauffeur", () => {
  it("création : jeton renvoyé par la base, sous la session du chauffeur", async () => {
    db.replies.push([[{ token: TOKEN }]]);
    expect(await createFeed(D)).toBe(TOKEN);
    expect(db.calls[0]!.userId).toBe(D);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.create_calendar_feed()");
  });

  it("révocation et état", async () => {
    await revokeFeed(D);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.revoke_calendar_feed()");
    db.replies.push([[{ created_at: "2026-12-17T16:00:00Z", last_read_at: null }]]);
    expect(await getFeedState(D)).toEqual({ createdAt: new Date("2026-12-17T16:00:00Z"), lastReadAt: null });
    db.replies.push([[]]);
    expect(await getFeedState(D)).toBeNull();
  });
});
