/**
 * La France métropolitaine (Corse comprise), en contour simplifié : assez précis pour refuser Londres, Bruxelles,
 * Genève, Bâle, Turin, Barcelone ou les îles Anglo-Normandes, sans exclure une adresse du littoral.
 * Points en degrés (longitude, latitude), sens horaire, côtes légèrement poussées vers la mer.
 */
type Point = { lon: number; lat: number };

const MAINLAND: [number, number][] = [
  [2.54, 51.12], [2.95, 50.79], [3.15, 50.79], [3.185, 50.75], [3.26, 50.705], [3.28, 50.53], [3.6, 50.5], [4.15, 50.27], [4.87, 50.17], [5.0, 49.79], [5.82, 49.55], [6.37, 49.46], [6.73, 49.17],
  [7.45, 49.17], [8.2, 48.98], [7.8, 48.5], [7.58, 47.95], [7.545, 47.595], [6.95, 47.45], [6.45, 46.97], [6.1, 46.58], [5.97, 46.21],
  [6.1, 46.14], [6.3, 46.25], [6.8, 46.43], [6.85, 46.12], [7.04, 45.92], [6.8, 45.62], [7.15, 45.25], [6.63, 45.11], [6.98, 44.83],
  [6.85, 44.5], [7.68, 44.17], [7.55, 43.75], [7.35, 43.55], [6.6, 42.98], [5.8, 42.95], [4.5, 43.3], [3.6, 43.2], [3.0, 42.75],
  [3.25, 42.43], [2.6, 42.3], [1.73, 42.43], [1.45, 42.6], [0.7, 42.7], [-0.3, 42.78], [-0.75, 42.92], [-1.45, 43.0], [-1.8, 43.33],
  [-1.95, 43.45], [-1.45, 44.4], [-1.42, 45.0], [-1.45, 46.0], [-2.45, 46.75], [-2.65, 47.25], [-3.6, 47.6], [-4.55, 47.7], [-4.85, 48.05],
  [-5.2, 48.35], [-4.85, 48.75], [-3.0, 48.95], [-1.75, 48.72], [-1.66, 49.15], [-1.98, 49.72], [-1.2, 49.8], [0.0, 49.55], [1.1, 50.15],
  [1.5, 50.95],
];
const CORSICA: [number, number][] = [[8.45, 41.3], [9.35, 41.3], [9.65, 42.05], [9.6, 43.1], [9.3, 43.1], [8.45, 42.35]];

function inside(p: Point, poly: [number, number][]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > p.lat !== yj > p.lat && p.lon < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function inMetropolitanFrance(p: Point): boolean {
  if (!Number.isFinite(p.lon) || !Number.isFinite(p.lat)) return false;
  return inside(p, MAINLAND) || inside(p, CORSICA);
}
