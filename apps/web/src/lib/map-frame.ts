import type { Point } from "@/lib/address-search";

/** Projection Web Mercator et cadrage d'une petite carte, sans bibliothèque. */
export const TILE = 256;
export type Frame = { zoom: number; left: number; top: number; width: number; height: number };

export function project({ lat, lon }: Point, zoom: number): { x: number; y: number } {
  const size = TILE * 2 ** zoom;
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { x: ((lon + 180) / 360) * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size };
}

/** Zoom entier le plus proche qui montre tous les points avec une marge. */
export function fitFrame(points: readonly Point[], width: number, height: number, margin = 48): Frame | null {
  if (!points.length || width <= 0 || height <= 0) return null;
  for (let zoom = 16; zoom >= 3; zoom--) {
    const xy = points.map((p) => project(p, zoom));
    const x0 = Math.min(...xy.map((p) => p.x)), x1 = Math.max(...xy.map((p) => p.x));
    const y0 = Math.min(...xy.map((p) => p.y)), y1 = Math.max(...xy.map((p) => p.y));
    if ((x1 - x0 <= width - 2 * margin && y1 - y0 <= height - 2 * margin) || zoom === 3) {
      return { zoom, width, height, left: Math.round((x0 + x1) / 2 - width / 2), top: Math.round((y0 + y1) / 2 - height / 2) };
    }
  }
  return null;
}

export const toPixel = (p: Point, f: Frame) => { const { x, y } = project(p, f.zoom); return { x: x - f.left, y: y - f.top }; };

export function frameTiles(f: Frame): { key: string; x: number; y: number; src: string }[] {
  const n = 2 ** f.zoom, out = [];
  for (let ty = Math.floor(f.top / TILE); ty * TILE < f.top + f.height; ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(f.left / TILE); tx * TILE < f.left + f.width; tx++) {
      const col = ((tx % n) + n) % n;
      out.push({
        key: `${f.zoom}/${tx}/${ty}`, x: tx * TILE - f.left, y: ty * TILE - f.top,
        src: `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX=${f.zoom}&TILEROW=${ty}&TILECOL=${col}`,
      });
    }
  }
  // Garde-fou : une petite carte n'a jamais besoin de plus de tuiles.
  return out.slice(0, 40);
}
