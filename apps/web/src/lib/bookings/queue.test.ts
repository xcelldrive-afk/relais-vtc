import { describe, expect, it } from "vitest";
import { bookingQueueHref, requestTiming } from "./queue";

describe("file du chauffeur", () => {
  it("conserve le filtre et la recherche entre deux pages", () => {
    expect(bookingQueueHref("a-traiter", "web", "Nantes Gare", 2)).toBe("/espace/courses?vue=a-traiter&filtre=web&q=Nantes+Gare&page=2");
    expect(bookingQueueHref("a-venir", "devis", "", 1)).toBe("/espace/courses?vue=a-venir");
  });

  it.each([[0, "passée"], [1, "proche"], [120, "proche"], [121, "à venir"]] as const)("à %dm, classe le départ en %s", (m, expected) => {
    const now = new Date("2026-12-20T08:00:00Z");
    expect(requestTiming(new Date(now.getTime() + m * 60_000), now)).toBe(expected);
  });
});
