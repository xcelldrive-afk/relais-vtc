import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { placesLike, setListForTests } from "./places";
import { suggest } from "./suggest";

vi.mock("server-only", () => ({}));
/** Lignes au format de ops/lieux/fabriquer.py. Noms d'essai, sauf monuments et services publics. */
const LIST = [
  " camping bois exemple\t pornic\tCamping du Bois Exemple|camping||Pornic|44|47.12000|-2.05000",
  " chateau ducs bretagne\t nantes\tChâteau des ducs de Bretagne|monument|4 Place Marc Elder|Nantes|44|47.21580|-1.54980",
  " hotel essai atlantique\t nantes\tHôtel Essai Atlantique|hotel|24 Rue Exemple|Nantes|44|47.21400|-1.55900",
  " hotel essai atlantique\t brest\tHôtel Essai Atlantique|hotel||Brest|29|48.39000|-4.48600",
  " hotel ville mairie\t reze\tHôtel de Ville|etat|Place Jean-Baptiste Daviais|Rezé|44|47.19100|-1.56900",
  " lycee clemenceau ecole\t nantes\tLycée Clemenceau|ecole|1 Rue Georges Clemenceau|Nantes|44|47.21900|-1.54600",
  " prefecture loire atlantique\t nantes\tPréfecture de la Loire-Atlantique|etat|6 Quai Ceineray|Nantes|44|47.22000|-1.55300",
  " fourchette exemple restaurant\t nantes\tLa Fourchette Exemple|restaurant|4 Place Exemple|Nantes|44|47.21300|-1.56200",
  " vertou plage bar\t biarritz\tVertou Plage|cafe||Biarritz|64|43.48000|-1.56000",
].join("\n") + "\n";
const NANTES = { lat: 47.218, lon: -1.554 }, BREST = { lat: 48.39, lon: -4.486 };
beforeAll(() => setListForTests(LIST)); afterAll(() => setListForTests(null));
const labels = (q: string, near = NANTES) => placesLike(q, near).map((k) => k.place.label);

describe("lieux connus", () => {
  it("par leur nom, avec la rue et la ville", () => {
    expect(labels("hotel essai atlantique")).toEqual(["Hôtel Essai Atlantique, 24 Rue Exemple, Nantes (44)", "Hôtel Essai Atlantique, Brest (29)"]);
    expect(labels("hotel essai atlantique", BREST)[0]).toBe("Hôtel Essai Atlantique, Brest (29)");
    expect(labels("essai atlantique brest")).toEqual(["Hôtel Essai Atlantique, Brest (29)"]);
    expect(labels("restaurant la fourchette nantes")).toEqual(["La Fourchette Exemple, 4 Place Exemple, Nantes (44)"]);
    expect(labels("château des ducs")).toEqual(["Château des ducs de Bretagne, 4 Place Marc Elder, Nantes (44)"]);
    expect(labels("camping bois")).toEqual(["Camping du Bois Exemple, Pornic (44)"]);
  });
  it("mot courant et ville : « mairie de Rezé », « lycée Clemenceau », « préfecture »", () => {
    expect(labels("mairie de Rezé")).toEqual(["Hôtel de Ville, Place Jean-Baptiste Daviais, Rezé (44)"]);
    expect(labels("lycée clem")).toEqual(["Lycée Clemenceau, 1 Rue Georges Clemenceau, Nantes (44)"]);
    expect(labels("préfecture de nantes")[0]).toMatch(/^Préfecture/);
  });
  it("faute de frappe : trouvé, mais pas annoncé comme sûr", () => {
    expect(placesLike("lycée clemanceau", NANTES)).toMatchObject([{ sure: false, place: { label: expect.stringContaining("Clemenceau") } }]);
  });
  it("un genre tout seul, ou un nom absent : rien", () => { for (const q of ["hotel", "restaurant", "mairie", "hotel introuvable nantes", "", "12"]) expect(labels(q), q).toEqual([]); });
});
describe("dans le champ d'adresse", () => {
  const ign = async () => [];
  const list = async (q: string) => (await suggest(q, null, ign))!.places.map((p) => p.label);
  it("le lieu d'abord ; mais une ville reste une ville", async () => {
    expect((await list("hotel essai atlantique nantes"))[0]).toBe("Hôtel Essai Atlantique, 24 Rue Exemple, Nantes (44)");
    expect((await list("Vertou"))[0]).toBe("Vertou (44), centre");
  });
  it("un monument célèbre passe avant une ville au nom plus long, pas avant une ville écrite en entier", async () => {
    setListForTests(LIST + " musee louvre\t paris\tMusée du Louvre|musee*||Paris|75|48.86100|2.33600\n chateau vertou\t biarritz\tChâteau de Vertou|monument*||Biarritz|64|43.48000|-1.56000\n");
    expect((await list("louvre")).slice(0, 2)).toEqual(["Musée du Louvre, Paris (75)", "Louvres (95), centre"]);
    expect((await list("Vertou"))[0]).toBe("Vertou (44), centre");
    expect((await list("vert"))[0]).toBe("Vertou (44), centre");
    setListForTests(LIST);
  });
  it("liste absente : la recherche continue", async () => {
    setListForTests(""); expect((await list("Vertou"))[0]).toBe("Vertou (44), centre"); setListForTests(LIST);
  });
});
/** La vraie liste, telle qu'elle part en ligne. */
describe("fichier des lieux", () => {
  beforeAll(() => setListForTests(null)); afterAll(() => setListForTests(LIST));
  it("se lit, et trouve hôtels, campings, monuments, écoles et services publics", () => {
    const paris = { lat: 48.857, lon: 2.352 };
    for (const [q, near, first] of [["hôtel oceania nantes", NANTES, "Oceania Hôtel de France Nantes, 24 Rue Crébillon"], ["la cigale nantes", NANTES, "La Cigale, 4 Place Graslin"], ["tour eiffel", paris, "Tour Eiffel, 5 Avenue Anatole France"], ["lycée guisthau", NANTES, "Lycée général Gabriel Guist'Hau"], ["mairie de nantes", NANTES, "Hôtel de ville de Nantes"], ["préfecture nantes", NANTES, "Préfecture de la Loire-Atlantique"], ["camping le fief saint brevin", NANTES, "Camping Le Fief"], ["école centrale nantes", NANTES, "Centrale Nantes"], ["chu nantes", NANTES, "Hôtel Dieu, Boulevard Jean Monnet"], ["hôpital laennec", NANTES, "Hôpital Nord Guillaume et René Laennec"], ["chu angers", NANTES, "CHU d'Angers"], ["zénith nantes", NANTES, "Zénith Nantes Métropole"]] as const) expect(labels(q, near)[0], q).toContain(first);
    expect(labels("chu nantes")[1]).toContain("Laennec");
    expect(labels("airbnb")).toEqual([]);
  });
  it("répond vite, même pour un mot très courant", () => {
    const t0 = performance.now(); for (const q of ["saint nazaire hotel", "nantes", "introuvable zzz", "centrale"]) labels(q);
    expect(performance.now() - t0).toBeLessThan(3000);
  });
});
