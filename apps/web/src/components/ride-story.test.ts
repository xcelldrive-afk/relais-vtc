import { describe, expect, it, vi } from "vitest";
vi.mock("./icons", () => ({ Icon: () => null }));
import { pace } from "./ride-story";

describe("rythme du récit", () => {
  it("s'arrête sur chaque étape, va jusqu'au bout et ne recule jamais", () => {
    for (const i of [0, 1, 2]) { expect(pace(i, 3)).toBe(i); expect(pace(i + .15, 3)).toBe(i); expect(pace(i + .9, 3)).toBe(i + 1); }
    expect(pace(3, 3)).toBe(3);
    let before = 0;
    for (let s = 0; s <= 3; s += .01) { const p = pace(s, 3); expect(p).toBeGreaterThanOrEqual(before); before = p; }
  });
});
