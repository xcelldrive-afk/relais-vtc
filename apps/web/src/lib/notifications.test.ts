import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { listNotifications, markAllRead, markRead, unreadCount } = await import("./notifications");

const D = "11111111-1111-1111-1111-111111111111";
beforeEach(() => db.reset());

describe("notifications", () => {
  it("liste convertie, la plus récente d'abord", async () => {
    db.replies.push([[{ id: "12", kind: "new_offer", title: "Nouvelle course disponible", body: "18/06 à 06:00 · …", link: "/espace/propositions", created_at: "2026-12-16T12:00:00Z", read_at: null }]]);
    await expect(listNotifications(D)).resolves.toEqual([
      { id: 12, kind: "new_offer", title: "Nouvelle course disponible", body: "18/06 à 06:00 · …", link: "/espace/propositions", createdAt: new Date("2026-12-16T12:00:00Z"), read: false },
    ]);
    expect(db.calls[0]!.queries[0]!.text).toContain("ORDER BY created_at DESC");
  });

  it("compteur des non lues", async () => {
    db.replies.push([[{ n: "3" }]]);
    await expect(unreadCount(D)).resolves.toBe(3);
  });

  it("tout marquer comme lu : seulement les non lues", async () => {
    await markAllRead(D);
    expect(db.calls[0]!.queries[0]!.text).toContain("read_at IS NULL");
  });

  it("identifiant non entier : aucune requête", async () => {
    await markRead(D, "abc");
    expect(db.calls).toHaveLength(0);
  });
});
