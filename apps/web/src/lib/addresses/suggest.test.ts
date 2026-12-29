import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Place } from "@/lib/address-search";
import { setListForTests } from "./places";
import { suggest, townsLike } from "./suggest";

vi.mock("server-only", () => ({}));
const a = (label: string, lon: number, lat: number): Place => ({ label, lon, lat, kind: "address" });
const p = (label: string, lon: number, lat: number): Place => ({ label, lon, lat, kind: "poi" });
/** Réponses réelles de la recherche publique, relevées les 28 et 29/12/2026. */
const REAL: Record<string, Place[]> = {
  "vert": [p("Vert", -0.578303, 44.088838)],
  "gare nan": [a("Gare Nant Comberedonde 12230 Nant", 3.318238, 43.963448), a("Place de la Gare 92000 Nanterre", 2.196438, 48.895271), a("Avenue de la Gare 87140 Nantiat", 1.164863, 46.007678)],
  "aeroport nant": [p("Aéroport de Metz-Nancy-Lorraine", 6.249318, 48.98035), a("Voie Communale Aeroport Nancy Essey 54510 Tomblaine", 6.226989, 48.691784)],
  "La Baule": [a("La Baule 46500 Alvignac", 1.695749, 44.839857), p("La Baule-Escoublac", -2.356034, 47.292177), p("la Baule, Mégevette", 6.507264, 46.219582)],
  "Vertou": [p("Vertou", -1.472573, 47.153083), p("Vertou, Les Sables-d'Olonne", -1.766925, 46.549166)],
  "saint-Herblain": [p("Peloton Motorisé-St Herblain, Saint-Herblain", -1.589009, 47.235818), p("Saint-Herblain", -1.639173, 47.218077), a("Route de Saint Herblain 44100 Nantes", -1.601334, 47.210438)],
  "12 rue crebi": [a("12 Rue Crébillon 44000 Nantes", -1.560252, 47.213888), a("12 Rue Crebillon 21000 Dijon", 5.035046, 47.318455), a("12 Rue Crébillon 94300 Vincennes", 2.439376, 48.851313)],
  "25 rue paul belami nantes": [a("25 Rue Paul Bellamy 44000 Nantes", -1.557053, 47.222623), a("Rue Joachim du Bellay 44300 Nantes", -1.570119, 47.25333)],
  "15 bd guisthau nantes": [a("15 Boulevard Gabriel Guist'Hau 44000 Nantes", -1.566103, 47.216168), a("15 Boulevard Auguste Péneau 44300 Nantes", -1.516678, 47.227637)],
  "hotel oceania nantes": [p("Hôtel-Dieu, Nantes", -1.553297, 47.211874), a("Avenue de l'Hôtel Dieu 44000 Nantes", -1.550623, 47.211605)],
  "cité des congrès": [p("Cité des Congrès, Nantes", -1.543093, 47.212696), a("Cité de Nantes 33300 Bordeaux", -0.553543, 44.876604)],
  "guerrande": [p("Guerrande, Ploudiry", -4.166696, 48.470288), p("Guérande", -2.414631, 47.327594), a("guérande 44430 Le Loroux-Bottereau", -1.363406, 47.210825)],
  "atlantis": [p("Atlantis, Saint-Herblain", -1.629344, 47.220956), p("Atlantis, Massy", 2.267585, 48.724633)],
  "Aéroport": [p("Aéroport", -56.179073, 46.766483)],
};
// Ici, villes, gares et recherche publique seulement : les lieux connus ont leurs tests.
beforeAll(() => setListForTests("")); afterAll(() => setListForTests(null));
const ign = async (q: string) => REAL[q] ?? [];
const labels = async (q: string, near: { lat: number; lon: number } | null = null) => (await suggest(q, near, ign))!.places.map((x) => x.label);
const VERTOU = { lat: 47.16869, lon: -1.46929 }, LYON = { lat: 45.748, lon: 4.846 };

describe("pendant la frappe", () => {
  it("une ville dès ses premières lettres, la plus grande d'abord", async () => {
    expect((await labels("vert"))[0]).toBe("Vertou (44), centre");
    expect((await labels("guér"))[0]).toBe("Guérande (44), centre");
    expect((await labels("la roch"))[0]).toMatch(/^La Roche/);
    expect((await labels("croisic"))[0]).toBe("Le Croisic (44), centre");
    expect((await labels("St Herblain"))[0]).toBe("Saint-Herblain (44), centre");
    expect((await labels("nantes centre"))[0]).toBe("Nantes (44), centre");
  });
  it("des villes au même nom : le département les distingue, la plus proche du trajet passe devant", () => {
    const first = (near: typeof LYON | null) => townsLike("saint-denis", near)[0]!.label;
    expect(first(null)).toBe("Saint-Denis (93), centre");
    expect(townsLike("vert", LYON).map((t) => t.label)).not.toContain("Vertou (44), centre");
  });
  it("gares et aéroports, avant même la fin du mot", async () => {
    expect((await labels("gare nan"))[0]).toBe("Gare de Nantes");
    expect((await labels("aeroport nant"))[0]).toBe("Aéroport Nantes Atlantique");
    expect((await labels("aérop"))[0]).toBe("Aéroport Nantes Atlantique");
    expect((await labels("montparn"))[0]).toBe("Gare Montparnasse (Paris)");
    expect(await labels("nantes")).toEqual(expect.arrayContaining(["Nantes (44), centre", "Gare de Nantes", "Aéroport Nantes Atlantique"]));
  });
  it("« gare », « aéroport » : près de l'autre lieu du trajet, sinon Nantes ; jamais l'outre-mer", async () => {
    expect((await labels("Aéroport", LYON))[0]).toBe("Aéroport Lyon-Saint-Exupéry");
    expect(await labels("Aéroport")).toEqual(["Aéroport Nantes Atlantique"]);
    expect((await labels("gare", VERTOU))[0]).toBe("Gare de Nantes");
  });
});
describe("la bonne adresse, une seule fois", () => {
  it("La Baule est au bord de la mer", async () => {
    const list = await labels("La Baule");
    expect(list[0]).toBe("La Baule, centre");
    expect(list.filter((l) => /^La Baule(?:,|-Escoublac)/.test(l))).toHaveLength(1);
  });
  it("Vertou n'est pas proposé deux fois", async () => { expect((await labels("Vertou")).filter((l) => /^Vertou(?: \(44\))?(?:, centre)?$/.test(l))).toEqual(["Vertou (44), centre"]); });
  it("numéro et rue : mot en cours de frappe et fautes acceptés, autres rues écartées", async () => {
    expect(await labels("12 rue crebi", VERTOU)).toEqual(["12 Rue Crébillon 44000 Nantes", "12 Rue Crébillon 94300 Vincennes", "12 Rue Crebillon 21000 Dijon"]);
    expect(await labels("25 rue paul belami nantes")).toEqual(["25 Rue Paul Bellamy 44000 Nantes"]);
    expect(await labels("15 bd guisthau nantes")).toEqual(["15 Boulevard Gabriel Guist'Hau 44000 Nantes"]);
  });
  it("nom mal écrit : la ville proche est proposée", async () => {
    for (const [q, town] of [["guerrande", "Guérande (44), centre"], ["carkefou", "Carquefou (44), centre"], ["pornike", "Pornic (44), centre"], ["marseile", "Marseille (13), centre"]] as const) expect((await labels(q))[0], q).toBe(town);
    expect((await labels("guerrande")).filter((l) => /^Guérande/.test(l))).toHaveLength(1);
    // Un lieu bien écrit n'est pas pris pour une ville.
    expect((await labels("atlantis"))[0]).toBe("Atlantis, Saint-Herblain");
    expect((await labels("cité des congrès"))[0]).toBe("Cité des Congrès, Nantes");
  });
  it("lieu : celui qui porte ce nom", async () => { expect(await labels("cité des congrès")).toEqual(["Cité des Congrès, Nantes"]); });
});
describe("honnête quand il ne trouve pas", () => {
  it("hôtel absent de la base : des lieux proches, annoncés comme tels", async () => {
    expect(await suggest("hotel oceania nantes", null, ign)).toMatchObject({ approx: true, places: [{ label: "Hôtel-Dieu, Nantes" }, {}] });
    expect(await suggest("zzz qqq", null, ign)).toEqual({ places: [], approx: false });
  });
  it("service en panne : nos listes répondent, sinon la panne est dite", async () => {
    const down = async () => null;
    expect((await suggest("Vertou", null, down))!.places[0]!.label).toBe("Vertou (44), centre");
    expect(await suggest("12 rue Exemple", null, down)).toBeNull();
  });
  it("rapide, même sur un texte long", async () => {
    const t0 = Date.now();
    for (const q of ["v".repeat(200), "guerrande", "saint ".repeat(30), "carkefou"]) await suggest(q, null, ign);
    expect(Date.now() - t0).toBeLessThan(1500);
  });
});
