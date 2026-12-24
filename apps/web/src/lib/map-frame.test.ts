import { expect, it } from "vitest";
import { fitFrame, frameTiles, project, toPixel } from "./map-frame";

const gare = { lat: 47.2173, lon: -1.5419 }, aeroport = { lat: 47.1569, lon: -1.6011 };
it("projection connue : centre du monde", () => { expect(project({ lat: 0, lon: 0 }, 0)).toEqual({ x: 128, y: 128 }); });
it("tous les points tiennent dans le cadre", () => {
  const f = fitFrame([gare, aeroport], 358, 288)!;
  for (const p of [gare, aeroport]) { const { x, y } = toPixel(p, f); expect(x).toBeGreaterThan(40); expect(x).toBeLessThan(318); expect(y).toBeGreaterThan(40); expect(y).toBeLessThan(248); }
});
it("les tuiles couvrent tout le cadre", () => {
  const f = fitFrame([gare, aeroport], 358, 288)!, tiles = frameTiles(f);
  expect(Math.min(...tiles.map((t) => t.x))).toBeLessThanOrEqual(0);
  expect(Math.max(...tiles.map((t) => t.x)) + 256).toBeGreaterThanOrEqual(358);
  expect(Math.max(...tiles.map((t) => t.y)) + 256).toBeGreaterThanOrEqual(288);
});
it("sans point ou sans place : pas de carte", () => { expect(fitFrame([], 300, 300)).toBeNull(); expect(fitFrame([gare], 0, 300)).toBeNull(); });
