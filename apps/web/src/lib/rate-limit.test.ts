import { describe, expect, it } from "vitest";
import { clientKey, createLimiter } from "./rate-limit";

describe("createLimiter", () => {
  it("laisse passer jusqu'à la limite, puis refuse dans la même fenêtre", () => {
    const allow = createLimiter({ max: 3, windowMs: 60_000 });
    const t = 1_000_000;
    expect([allow("a", t), allow("a", t + 1), allow("a", t + 2)]).toEqual([true, true, true]);
    expect(allow("a", t + 3)).toBe(false);
    expect(allow("b", t + 3)).toBe(true);
  });

  it("la fenêtre passée, le visiteur peut recommencer", () => {
    const allow = createLimiter({ max: 1, windowMs: 1000 });
    expect(allow("a", 0)).toBe(true);
    expect(allow("a", 500)).toBe(false);
    expect(allow("a", 1001)).toBe(true);
  });

  it("mémoire bornée : les plus anciens visiteurs sont oubliés", () => {
    const allow = createLimiter({ max: 1, windowMs: 60_000, maxKeys: 2 });
    allow("a", 0);
    allow("b", 1);
    allow("c", 2);
    expect(allow("a", 3)).toBe(true);
  });
});

describe("clientKey", () => {
  it("première adresse de x-forwarded-for, sinon x-real-ip, sinon « inconnu »", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }))).toBe("203.0.113.5");
    expect(clientKey(new Headers({ "x-real-ip": "198.51.100.7" }))).toBe("198.51.100.7");
    expect(clientKey(new Headers())).toBe("inconnu");
  });
});
