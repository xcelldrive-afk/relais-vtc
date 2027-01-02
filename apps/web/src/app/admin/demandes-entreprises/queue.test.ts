import { describe, expect, it } from "vitest";
import { groupBusinessQueue, parseQueueFilter } from "./queue";

const now = "2026-12-22T13:00";
const future = { past: false, date: "2026-12-23T09:00" };
const published = { published: true, expires: "2026-12-22T15:00" };

describe("file devis du pilote", () => {
  it("priorise la poursuite même si le devis a expiré", () => {
    const row = { ...future, quote: { ...published, expires: now, response: "proceed" as const } };
    expect(groupBusinessQueue([row], now).action).toEqual([row]);
  });
  it("sépare brouillons, attentes, expirations et refus", () => {
    const draft = { ...future, quote: { published: false, expires: now } };
    const wait = { ...future, quote: published };
    const expired = { ...future, quote: { ...published, expires: now } };
    const declined = { ...future, quote: { ...published, response: "decline" as const } };
    const past = { ...future, past: true, quote: { ...published, response: "proceed" as const } };
    expect(groupBusinessQueue([draft,wait,expired,declined,past],now)).toEqual({
      action:[draft], waiting:[wait], history:[expired,declined,past],
    });
  });
  it("trie les actions par départ et les attentes par échéance sans altérer la source", () => {
    const late = { ...future, date: "2026-12-23T11:00" };
    const soon = { ...future, quote: { ...published, expires: "2026-12-22T13:10" } };
    const later = { ...future, quote: published };
    const source = [late,future,later,soon];
    const g = groupBusinessQueue(source,now);
    expect(g.action).toEqual([future,late]);
    expect(g.waiting).toEqual([soon,later]);
    expect(source).toEqual([late,future,later,soon]);
  });
  it("utilise la vue complète pour les filtres inconnus ou multiples", () => {
    expect(parseQueueFilter("waiting")).toBe("waiting");
    expect(parseQueueFilter(["history","action"])).toBe("all");
    expect(parseQueueFilter("inconnu")).toBe("all");
  });
  it("sort une course créée des actions, puis la range une fois close", () => {
    const quote = { ...published, response: "proceed" as const };
    const running = { ...future, past: true, quote, booking: { status: "en_route" } }, done = { ...future, quote, booking: { status: "completed" } };
    expect(groupBusinessQueue([running,done], now)).toEqual({ action: [], waiting: [running], history: [done] });
  });
});
