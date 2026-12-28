/** Fibres de lumière de l'accueil : géométrie seule, sans dessin. Le hasard est fixé, le tracé est donc toujours le même. */
export type Point = { x: number; y: number };
export type Fibre = { /** Rang du lieu rejoint. */ place: number; points: Point[]; sway: number; phase: number; weight: number; delay: number };

/** Suite pseudo-aléatoire stable (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const cubic = (a: number, b: number, c: number, d: number, t: number) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };

/** Un faisceau serré au départ, qui s'ouvre et finit exactement sur chaque lieu. `down` : la carte est sous la recherche (téléphone). */
export function fibresTo(origin: Point, places: readonly Point[], down: boolean, perPlace = 3, steps = 40): Fibre[] {
  const rnd = seeded(44);
  return places.flatMap((p, place) => Array.from({ length: perPlace }, () => {
    const dx = p.x - origin.x, dy = p.y - origin.y, a = rnd() - .5, b = rnd() - .5, near = .34 + rnd() * .2, far = .18 + rnd() * .2;
    const c1 = down ? { x: origin.x + a * 26, y: origin.y + dy * near } : { x: origin.x + dx * near, y: origin.y + a * 34 };
    const c2 = down ? { x: p.x + b * 40, y: p.y - dy * far } : { x: p.x - dx * far, y: p.y + b * 48 };
    const points = Array.from({ length: steps + 1 }, (_, i) => ({ x: cubic(origin.x, c1.x, c2.x, p.x, i / steps), y: cubic(origin.y, c1.y, c2.y, p.y, i / steps) }));
    return { place, points, sway: 3 + rnd() * 9, phase: rnd() * Math.PI * 2, weight: .5 + rnd() * .5, delay: rnd() * .28 };
  }));
}

/** Les lieux trouvés par la recherche : les lieux précis d'abord ; sinon tous ceux de la région trouvée, ou de celle de l'événement. */
export function litPlaces(places: readonly { slug: string; region: string }[], hrefs: readonly string[]): Set<string> {
  const exact = hrefs.flatMap((href) => { const slug = href.split(/[#/]/).at(-1); return places.filter((p) => p.slug === slug); });
  const roots = new Set(hrefs.map((href) => href.split("#")[0]));
  return new Set((exact.length ? exact : places.filter((p) => roots.has(p.region))).map((p) => p.slug));
}
