import { describe, expect, it } from "vitest";
import { fibresTo, litPlaces } from "./fibres";

const origin = { x: 600, y: 500 }, places = [{ x: 900, y: 200 }, { x: 1100, y: 640 }];
describe("fibres de l'accueil", () => {
  it("partent de la recherche et finissent exactement sur chaque lieu", () => {
    for (const down of [false, true]) for (const f of fibresTo(origin, places, down)) {
      expect(f.points[0]).toEqual(origin);
      expect(f.points.at(-1)!.x).toBeCloseTo(places[f.place]!.x); expect(f.points.at(-1)!.y).toBeCloseTo(places[f.place]!.y);
    }
  });
  it("gardent le même tracé d'une visite à l'autre", () => expect(fibresTo(origin, places, false)).toEqual(fibresTo(origin, places, false)));
  it("s'allument vers le lieu tapé, ou vers toute sa région", () => {
    const p = [{ slug: "gare-de-nantes", region: "/r/pdl" }, { slug: "gare-angers", region: "/r/pdl" }, { slug: "gare-de-brest", region: "/r/bzh" }];
    expect([...litPlaces(p, ["/r/pdl#gare-de-nantes"])]).toEqual(["gare-de-nantes"]);
    expect([...litPlaces(p, ["/chauffeurs/nantes/gare-de-nantes"])]).toEqual(["gare-de-nantes"]);
    expect([...litPlaces(p, ["/r/pdl#gare-de-nantes", "/r/pdl#evenements"])]).toEqual(["gare-de-nantes"]);
    expect([...litPlaces(p, ["/r/pdl"])]).toEqual(["gare-de-nantes", "gare-angers"]);
    expect([...litPlaces(p, ["/r/bzh#evenements"])]).toEqual(["gare-de-brest"]);
  });
});
