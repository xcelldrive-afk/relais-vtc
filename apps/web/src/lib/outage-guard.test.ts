import { describe, expect, it } from "vitest";
import { outageGuard } from "./outage-guard";

describe("pause après un échec", () => {
  it("un trajet sans réponse ne fait taire que lui", () => {
    let t = 0; const g = outageGuard(() => t);
    g.failed("a>b");
    expect([g.quiet("a>b"), g.quiet("c>d")]).toEqual([true, false]);
    t = 5 * 60_000; expect(g.quiet("a>b")).toBe(false);
  });
  it("trois échecs de suite arrêtent tout, une réponse remet le compte à zéro", () => {
    let t = 0; const g = outageGuard(() => t);
    g.failed("a"); g.failed("b"); g.ok("c"); g.failed("d"); g.failed("e");
    expect(g.quiet("c")).toBe(false);
    g.failed("f"); expect(g.quiet("c")).toBe(true);
    t = 5 * 60_000; expect(g.quiet("c")).toBe(false);
  });
});
