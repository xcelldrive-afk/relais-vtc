import { beforeAll, describe, expect, it, vi } from "vitest";
import { stepAt } from "@/components/night-ride";
import { drawNightDrive, skyAt, travel } from "./night-drive";
import { glued } from "./plural";

/** Un faux dessin qui note chaque ordre reçu. */
const record = (w: number, h: number, p: number) => {
  const calls: string[] = [], gradient = { addColorStop: (at: number, c: string) => { calls.push(`${at}${c}`); } };
  const ctx = new Proxy({}, {
    get: (_, k) => (k === "createLinearGradient" || k === "createRadialGradient" ? (...a: unknown[]) => { calls.push(`${String(k)}${a}`); return gradient; } : (...a: unknown[]) => { calls.push(`${String(k)}${a.map((x) => (typeof x === "object" ? "o" : x))}`); }),
    set: (_, k, v) => { calls.push(`${String(k)}=${typeof v === "object" ? "o" : v}`); return true; },
  });
  drawNightDrive(ctx as CanvasRenderingContext2D, { w, h, p });
  return calls;
};
beforeAll(() => { vi.stubGlobal("Path2D", class {}); });

describe("trajet de nuit", () => {
  it("la voiture part de zéro, arrive au bout et ne recule jamais", () => {
    expect(travel(0)).toBe(0); expect(travel(1)).toBe(1);
    let before = 0;
    for (let p = 0; p <= 1; p += .005) { const t = travel(p); expect(t).toBeGreaterThanOrEqual(before); before = t; }
  });
  it("même position, même image ; aucune valeur impossible, à toutes les tailles", () => {
    for (const [w, h] of [[320, 568], [390, 844], [1440, 900], [2560, 1300]] as const) for (const p of [0, .2, .45, .7, .95, 1]) {
      const calls = record(w, h, p); expect(calls.length).toBeGreaterThan(200); expect(calls.join("|")).not.toMatch(/NaN|Infinity|undefined/);
    }
    expect(record(390, 844, .5)).toEqual(record(390, 844, .5));
  });
  it("le ciel reste sombre en haut, là où le texte est posé", () => {
    for (let p = 0; p <= 1; p += .05) for (const c of [skyAt(p).top, skyAt(p).mid]) {
      const [r, g, b] = c.map((v) => { const s = v / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }) as [number, number, number];
      // Contre le texte sable (#f3efe0) : au moins 4,5 pour 1.
      expect((.862 + .05) / (.2126 * r + .7152 * g + .0722 * b + .05)).toBeGreaterThan(4.5);
    }
  });
  it("la dernière étape attend que la voiture arrive", () => {
    expect([0, .16, .2, .5, .85, .9, .92, 1].map((p) => stepAt(p, 3))).toEqual([0, 0, 1, 2, 2, 2, 3, 3]);
  });
  it("la ponctuation double reste collée au mot", () => expect(glued("Un compte ? Oui : « ici »")).toBe("Un compte\u00a0? Oui\u00a0: «\u00a0ici\u00a0»"));
});
