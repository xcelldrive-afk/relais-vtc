import { REGIONS, type Region } from "@relais/shared";
import { SHAPES } from "./france-map";

const middle = (r: Region) => { const [x, y, w, h] = SHAPES[r.code]!.box; return [x + w / 2, y + h / 2] as const; };
/** Les régions les plus proches, pour les liens de bas de page. */
export function neighbours(r: Region, count = 3): Region[] {
  const [x, y] = middle(r), far = (o: Region) => { const [a, b] = middle(o); return Math.hypot(a - x, b - y); };
  return REGIONS.filter((o) => o.slug !== r.slug).sort((a, b) => far(a) - far(b)).slice(0, count);
}
