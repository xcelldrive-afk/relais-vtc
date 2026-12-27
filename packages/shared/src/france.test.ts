import { describe, expect, it } from "vitest";
import { inMetropolitanFrance } from "./france";

const IN: [string, number, number][] = [
  ["Nantes", -1.5536, 47.2184], ["Paris", 2.3522, 48.8566], ["Brest", -4.4861, 48.3904], ["Lille", 3.0573, 50.6292],
  ["Dunkerque", 2.3768, 51.0343], ["Strasbourg", 7.7521, 48.5734], ["Mulhouse", 7.3359, 47.7508], ["Annecy", 6.1294, 45.8992],
  ["Nice", 7.262, 43.7102], ["Marseille", 5.3698, 43.2965], ["Perpignan", 2.8948, 42.6887], ["Hendaye", -1.7742, 43.3584],
  ["Biarritz", -1.5586, 43.4832], ["La Rochelle", -1.1508, 46.1603], ["Cherbourg", -1.6222, 49.6337], ["Aéroport Nantes Atlantique", -1.6078, 47.1532],
  ["Ajaccio", 8.7369, 41.9192], ["Bastia", 9.4509, 42.6977], ["Chamonix", 6.8694, 45.9237], ["Menton", 7.4975, 43.7747],
];
const OUT: [string, number, number][] = [
  ["Londres", -0.1276, 51.5072], ["Bruxelles", 4.3517, 50.8503], ["Genève", 6.1432, 46.2044], ["Bâle", 7.5886, 47.5596],
  ["Turin", 7.6869, 45.0703], ["Barcelone", 2.1734, 41.3851], ["Madrid", -3.7038, 40.4168], ["Jersey", -2.1312, 49.2144],
  ["Luxembourg", 6.1296, 49.6116], ["Karlsruhe", 8.4037, 49.0069], ["Gênes", 8.9463, 44.4056], ["Sardaigne", 9.1, 40.1],
];

describe("inMetropolitanFrance", () => {
  it.each(IN)("%s est en France", (_n, lon, lat) => expect(inMetropolitanFrance({ lon, lat })).toBe(true));
  it.each(OUT)("%s n'est pas en France", (_n, lon, lat) => expect(inMetropolitanFrance({ lon, lat })).toBe(false));
  it("coordonnées absurdes : non", () => {
    expect(inMetropolitanFrance({ lon: Number.NaN, lat: 47 })).toBe(false);
  });
});

describe("frontière du Nord et du Haut-Rhin", () => {
  it("accepte Roubaix, Tourcoing, Wattrelos et l'aéroport de Bâle-Mulhouse, refuse Mouscron, Tournai et Bâle", () => {
    for (const p of [{ lat: 50.694, lon: 3.175 }, { lat: 50.724, lon: 3.161 }, { lat: 50.701, lon: 3.215 }, { lat: 47.6007, lon: 7.5211 }]) expect(inMetropolitanFrance(p)).toBe(true);
    for (const p of [{ lat: 50.744, lon: 3.207 }, { lat: 50.606, lon: 3.388 }, { lat: 47.5596, lon: 7.5886 }]) expect(inMetropolitanFrance(p)).toBe(false);
  });
});
