import { describe, expect, it, vi } from "vitest";
import type { Place } from "@/lib/address-search";
import { knownPlaces, vagueKind } from "@/lib/addresses/known";
import { choose, hear, nearOf, newDialog, receive, stepOf, type Dialog } from "./dialog";
import { sound } from "@/lib/addresses/match";
import { findPlaces, soundsLike, type Lookup } from "./places";
import { SPOKEN_NAMES } from "./names";

const a = (label: string, lon: number, lat: number): Place => ({ label, lon, lat, kind: "address" });
const p = (label: string, lon: number, lat: number): Place => ({ label, lon, lat, kind: "poi" });
/** Réponses réelles de la recherche publique, relevées le 28/12/2026. */
const REAL: Record<string, Place[]> = {
  "Vertou": [p("Vertou", -1.472573, 47.153083), p("Vertou, Les Sables-d'Olonne", -1.766925, 46.549166), p("Vertoux, Lhommaizé", 0.62892, 46.431207)],
  "Vert tout": [a("Impasse du Pré Vert 27500 Toutainville", 0.470952, 49.361264), p("Vert-Toulon", 3.900865, 48.84631), a("Rue du Vert Touquet 59320 Sequedin", 2.985436, 50.625667)],
  "Nantes": [p("Nantes", -1.550083, 47.233975), a("Nantes 41230 Lassay-sur-Croisne", 1.625835, 47.382187), p("Nantes Métropole", -1.605583, 47.219777)],
  "CHU de Nantes": [p("la Seilleraye CHU de Nantes, Carquefou", -1.422286, 47.300908), a("Rue de Nantes 31500 Toulouse", 1.473222, 43.61284)],
  "Hôtel-Dieu Nantes": [a("Avenue de l'Hôtel Dieu 44000 Nantes", -1.550623, 47.211605), p("Hôtel-Dieu, Nantes", -1.553297, 47.211874), p("Parking Hôtel-Dieu, Nantes", -1.552316, 47.211448)],
  "12 rue Crébillon à Nantes": [a("12 Rue Crébillon 44000 Nantes", -1.560252, 47.213888)],
  "8 rue des Lilas à Orvault": [a("8 Rue des Lilas 44700 Orvault", -1.582166, 47.245321)],
  "Zénith": [p("Zénith, Toulouse", 1.409435, 43.594865), p("Zénith, Dijon", 5.056759, 47.35658), p("Zénith, Rivière-Salée", -60.967991, 14.51675)],
  "Hôtel Oceania Nantes": [p("Hôtel-Dieu, Nantes", -1.553297, 47.211874), a("Avenue de l'Hôtel Dieu 44000 Nantes", -1.550623, 47.211605), a("Rue de l'Hôtel de Ville 44000 Nantes", -1.555923, 47.217762)],
  "mairie de Rezé": [{ ...p("Hôtel de Ville, Place Jean-Baptiste Daviais, Rezé (44)", -1.569, 47.191), match: true }],
  "Cité des congrès Nantes": [p("Cité des Congrès, Nantes", -1.543093, 47.212696), a("Cité de Nantes 33300 Bordeaux", -0.553543, 44.876604), p("Cité Internationale des Congrès, Nantes", -1.544997, 47.213613)],
  "Stade de la Beaujoire": [a("Boulevard de la Beaujoire 44300 Nantes", -1.516163, 47.258744), a("Stade 95170 Deuil-la-Barre", 2.323079, 48.967034), p("Stade la Beaujoire-Louis Fonteneau, Nantes", -1.524133, 47.255987)],
  "Boulevard du Zénith Saint-Herblain": [a("Boulevard du Zénith 44800 Saint-Herblain", -1.628438, 47.231565), p("Passerelle Zénith-Atlantis, Saint-Herblain", -1.628656, 47.226271)],
};
const REZE = { lat: 47.1768, lon: -1.552 };
const lookup: Lookup = async (q) => REAL[q] ?? [];
const labels = async (q: string, near: typeof REZE | null = null) => { const r = await findPlaces(q, near, lookup); return r && [r.sure, ...r.places.map((x) => x.label)]; };

describe("du lieu entendu à la bonne adresse", () => {
  it("destinations, gares et aéroports : reconnus à leur nom, sans recherche", async () => {
    const none = vi.fn();
    const known = async (q: string) => { const r = await findPlaces(q, null, none); return [r!.sure, ...r!.places.map((x) => x.label)]; };
    expect(await known("La Baule")).toEqual([false, "La Baule, centre"]); // la recherche publique donne d'abord Alvignac, dans le Lot
    expect(await known("la baule")).toEqual([false, "La Baule, centre"]);
    expect(await known("Gare de Nantes")).toEqual([true, "Gare de Nantes"]);
    expect(await known("aéroport de nantes")).toEqual([true, "Aéroport Nantes Atlantique"]);
    expect(await known("Aéroport Nantes Atlantique")).toEqual([true, "Aéroport Nantes Atlantique"]);
    expect(await known("Nantes Atlantique")).toEqual([true, "Aéroport Nantes Atlantique"]);
    expect(await known("Roissy")).toEqual([true, "Aéroport Paris-Charles-de-Gaulle"]);
    expect((await known("Gare de Lyon")).slice(0, 2)).toEqual([false, "Gare de Lyon (Paris)"]);
    expect(none).not.toHaveBeenCalled();
  });
  it("« la gare », « l'aéroport » : ceux d'à côté, sinon rien", async () => {
    expect(["la gare", "Gare", "l'aéroport", "la gare SNCF", "gare de Nantes", "La Garenne"].map(vagueKind)).toEqual(["gare", "gare", "aeroport", "gare", null, null]);
    expect(await labels("Aéroport", REZE)).toEqual([false, "Aéroport Nantes Atlantique"]);
    expect((await labels("Gare", REZE))![1]).toBe("Gare de Nantes");
    expect(await labels("Aéroport")).toEqual([false]);
  });
  it("une ville : elle-même, pas ses homonymes", async () => {
    expect(await labels("Vertou")).toEqual([false, "Vertou"]);
    expect(await labels("Nantes")).toEqual([false, "Nantes"]);
  });
  it("numéro et rue : repris sans question s'il n'y en a qu'un", async () => {
    expect(await labels("12 rue Crébillon à Nantes")).toEqual([true, "12 Rue Crébillon 44000 Nantes"]);
    expect(await labels("8 rue des Lilas à Orvault")).toEqual([true, "8 Rue des Lilas 44700 Orvault"]);
  });
  it("jamais un autre lieu à la place de celui demandé", async () => {
    expect(await labels("Hôtel Oceania Nantes")).toEqual([false]);
    expect(await labels("mairie de Rezé")).toEqual([false, "Hôtel de Ville, Place Jean-Baptiste Daviais, Rezé (44)"]);
    expect(await labels("Cité des congrès Nantes")).toEqual([false, "Cité des Congrès, Nantes"]);
    expect(await labels("Stade de la Beaujoire")).toEqual([false, "Stade la Beaujoire-Louis Fonteneau, Nantes", "Boulevard de la Beaujoire 44300 Nantes"]);
    expect(await labels("Zénith")).toEqual([false, "Zénith, Toulouse", "Zénith, Dijon"]); // l'outre-mer est écarté
    expect((await labels("CHU de Nantes"))![1]).toBe("Hôtel-Dieu, Nantes");
    expect((await labels("Zénith de Nantes"))![1]).toBe("Boulevard du Zénith 44800 Saint-Herblain");
  });
  it("nom mal entendu : le nom proche est proposé, jamais choisi", async () => {
    expect(await labels("Vert tout")).toEqual([false, "Vertou"]);
    expect(["port nique", "car que fou", "or veau", "couet ron", "guérandes", "la bole", "clissons"].map(soundsLike)).toEqual(["Pornic", "Carquefou", "Orvault", "Couëron", "Guérande", "La Baule", "Clisson"]);
    for (const q of ["Marseille", "Toulouse", "12 rue Exemple", "Hôtel Oceania", "Bordeaux", "Lille"]) expect(soundsLike(q), q).toBeNull();
    for (const n of SPOKEN_NAMES) expect(sound(n).length, n).toBeGreaterThan(2);
  });
  it("service en panne : dit, jamais masqué", async () => {
    expect(await findPlaces("Vertou", null, async () => null)).toBeNull();
    expect((await findPlaces("Gare de Nantes", null, async () => null))!.sure).toBe(true);
  });
});

/** Conversation entière avec la vraie recherche : ce qui est « sûr » ne pose pas de question. */
async function talk(...texts: string[]): Promise<Dialog> {
  let d = newDialog();
  for (const t of texts) {
    d = hear(d, t, new Date("2026-12-28T19:00:00Z"));
    for (let s = stepOf(d); s.kind === "search"; s = stepOf(d)) { const r = await findPlaces(s.query, nearOf(d, s.side), lookup); d = receive(d, s.side, r?.places ?? null, r?.sure); }
  }
  return d;
}
describe("conversation avec de vraies adresses", () => {
  it("adresses sans ambiguïté : une phrase suffit", async () => {
    const d = await talk("demain à 8h du 12 rue Crébillon à Nantes à l'aéroport de Nantes pour deux personnes");
    expect(stepOf(d).kind).toBe("recap");
    expect(d).toMatchObject({ from: { label: "12 Rue Crébillon 44000 Nantes" }, to: { label: "Aéroport Nantes Atlantique" }, passengers: 2 });
  });
  it("« de la gare à Vertou » : l'arrivée d'abord, puis la gare la plus proche", async () => {
    let d = await talk("de la gare à Vertou demain à 9h");
    expect(stepOf(d)).toMatchObject({ kind: "choose", side: "to", places: [{ label: "Vertou" }] });
    d = await talk("de la gare à Vertou demain à 9h", "oui");
    expect(stepOf(d)).toMatchObject({ kind: "choose", side: "from", places: [{ label: "Gare de Nantes" }] });
  });
  it("« la gare » seule : la ville est demandée, puis ajoutée", async () => {
    let d = await talk("de la gare à l'aéroport demain à 9h");
    expect(d.error).toBe("Quelle gare ? Dites la ville.");
    d = await talk("de la gare à l'aéroport demain à 9h", "Nantes");
    expect(d.from!.label).toBe("Gare de Nantes");
    expect(stepOf(d)).toMatchObject({ kind: "choose", side: "to", places: [{ label: "Aéroport Nantes Atlantique" }] });
  });
  it("ville proposée, puis rue donnée : la rue est dans cette ville", async () => {
    const d = hear(await talk("de Nantes à La Baule"), "non, 12 rue Crébillon", new Date("2026-12-28T19:00:00Z"));
    expect(stepOf(d)).toEqual({ kind: "search", side: "from", query: "12 rue Crébillon à Nantes" });
  });
  it("pendant un choix : « oui » demande lequel, le trajet redit en entier repart de zéro", async () => {
    const two = receive(await talk("de Vertou à Clisson demain à 9h pour deux personnes"), "from", [p("A, Nantes", 0, 47), p("B, Nantes", 0, 47)]), now = new Date("2026-12-28T19:00:00Z");
    const start = { ...two, from: null, heard: { ...two.heard, from: "Vertou" } };
    expect(hear(start, "oui", now)).toMatchObject({ from: null, heard: { from: "Vertou" }, error: expect.stringContaining("Laquelle") });
    expect(hear(start, "de la gare de Nantes à Pornic", now)).toMatchObject({ heard: { from: "Gare de Nantes", to: "Pornic" }, pickupAt: "2026-12-29T09:00", passengers: 2 });
    expect(hear(start, "non, 12 rue des Deux Ponts à Rezé", now).heard.from).toBe("12 rue des Deux Ponts à Rezé");
    expect(hear(start, "non, l'hôtel Oceania Nantes", now).heard.from).toBe("Hôtel Oceania Nantes");
  });
  it("un lieu connu garde sa position publique", () => {
    expect(knownPlaces("La Baule")[0]).toMatchObject({ lat: 47.2867, lon: -2.3908 });
    expect(nearOf(choose(newDialog(), "from", REAL["Vertou"]![0]!), "to")).toEqual({ lat: 47.153083, lon: -1.472573 });
  });
});
