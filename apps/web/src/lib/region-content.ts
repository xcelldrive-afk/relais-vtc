/**
 * Contenu propre à chaque région : un repère utile, puis les grands événements.
 * Règle : un jour précis seulement s'il est publié par l'organisateur, un office de tourisme ou la presse (relevé le 27/12/2026) ; sinon le mois habituel.
 * Aucun lien avec les organisateurs. Une date passée disparaît d'elle-même.
 */
import { CITIES, crowKm, departmentByCode, hubsOfRegion, REGIONS, type Hub, type Region } from "@relais/shared";
import { CITY_PROFILES } from "./city-profiles";
import { REGION_LIFE } from "./territory-life";
import { DEPARTMENT_DATA } from "./department-data";
import { ORDER_ANSWER, type Faq } from "@/lib/local-content";

export type RegionEvent = {
  name: string; city: string; region: string; lat: number; lon: number; text: string;
  /** Mois habituel (1 à 12) et façon de le dire. */
  month: number; usual: string;
  /** Dates publiées, au format AAAA-MM-JJ. */
  start?: string; end?: string; url?: string;
};

export const regionPath = (slug: string) => `/chauffeurs/region/${slug}`;

/** Ce qu'il faut savoir avant d'arriver, région par région. */
export const TIPS: Record<string, string> = {
  "auvergne-rhone-alpes": "Lyon-Saint-Exupéry est l'aéroport principal. Grenoble et Chambéry servent surtout aux séjours à la montagne. En train, Lyon-Part-Dieu dessert toute la France, et Moûtiers est la porte des stations de la Tarentaise.",
  "bourgogne-franche-comte": "La région se rejoint surtout en TGV. Besançon Franche-Comté, Le Creusot et Mâcon-Loché sont des gares situées hors des villes : prévoyez la voiture avant de monter dans le train.",
  bretagne: "Rennes et Brest ont les deux principaux aéroports. Rennes, Saint-Malo, Vannes, Lorient, Quimper et Brest sont desservies par le TGV depuis Paris-Montparnasse.",
  "centre-val-de-loire": "Tours a deux gares : celle du centre, et Saint-Pierre-des-Corps, où s'arrêtent la plupart des TGV. À Orléans, beaucoup de trains s'arrêtent aux Aubrais, au nord de la ville. Vérifiez votre billet.",
  corse: "L'île a quatre aéroports : Ajaccio, Bastia, Calvi et Figari. Choisissez celui de votre côté de l'île : par les routes de montagne, un trajet court sur la carte peut être long.",
  "grand-est": "Strasbourg et Bâle-Mulhouse desservent l'Alsace, Metz-Nancy-Lorraine la Lorraine. L'aéroport de Bâle-Mulhouse a une sortie côté France et une côté Suisse : dites à votre chauffeur laquelle vous prenez.",
  "hauts-de-france": "À Lille, les gares Lille-Europe et Lille-Flandres sont voisines mais distinctes : vérifiez votre billet. L'aéroport de Paris-Beauvais est dans l'Oise, loin de Paris. La gare TGV Haute-Picardie est en pleine campagne, entre Amiens et Saint-Quentin.",
  "ile-de-france": "Roissy-Charles-de-Gaulle est au nord-est de Paris, Orly au sud. Donnez toujours votre terminal. Paris n'a pas de gare centrale : chaque grande gare dessert une partie de la France, et changer de gare demande de traverser la ville.",
  normandie: "Rouen, Caen, Le Havre, Cherbourg et Trouville-Deauville sont reliées à Paris-Saint-Lazare. Caen-Carpiquet et Deauville-Normandie sont les deux aéroports.",
  "nouvelle-aquitaine": "Bordeaux-Mérignac est l'aéroport principal. Biarritz, La Rochelle, Limoges, Pau et Bergerac évitent souvent une longue route : la région est la plus vaste de France métropolitaine.",
  occitanie: "Toulouse-Blagnac et Montpellier-Méditerranée sont les deux grands aéroports. Montpellier a deux gares TGV : Saint-Roch, au centre, et Sud de France, à l'extérieur de la ville. Vérifiez votre billet.",
  "pays-de-la-loire": "Nantes Atlantique est l'aéroport principal. Nantes, Angers, Le Mans et Saint-Nazaire sont desservies par le TGV. La gare de Nantes a deux accès, Nord et Sud : précisez le vôtre.",
  "provence-alpes-cote-d-azur": "Nice-Côte d'Azur est l'aéroport de la Riviera, Marseille-Provence est à Marignane. Les gares d'Avignon TGV et d'Aix-en-Provence TGV sont hors du centre : ne les confondez pas avec les gares de ville.",
};

const e = (region: string, name: string, city: string, lat: number, lon: number, month: number, usual: string, text: string, dates?: [string, string], url?: string): RegionEvent =>
  ({ region, name, city, lat, lon, month, usual, text, ...(dates ? { start: dates[0], end: dates[1] } : {}), ...(url ? { url } : {}) });

export const EVENTS: readonly RegionEvent[] = [
  e("auvergne-rhone-alpes", "Festival du court métrage", "Clermont-Ferrand", 45.78, 3.087, 1, "fin janvier", "Le rendez-vous international du film court.", ["2027-01-29", "2027-02-06"], "https://www.lecourt-clermont.org"),
  e("auvergne-rhone-alpes", "Nuits sonores", "Lyon", 45.748, 4.847, 5, "en mai", "Musiques électroniques dans plusieurs lieux de la ville.", ["2027-05-05", "2027-05-09"]),
  e("auvergne-rhone-alpes", "Festival du film d'animation", "Annecy", 45.909, 6.126, 6, "en juin", "Une semaine de cinéma d'animation au bord du lac.", ["2027-06-13", "2027-06-19"]),
  e("auvergne-rhone-alpes", "Jazz à Vienne", "Vienne", 45.526, 4.875, 6, "fin juin", "Deux semaines de concerts dans le théâtre antique.", ["2027-06-25", "2027-07-10"]),
  e("auvergne-rhone-alpes", "Musilac", "Aix-les-Bains", 45.692, 5.909, 7, "en juillet", "Pop et rock au bord du lac du Bourget.", ["2027-07-08", "2027-07-11"]),
  e("auvergne-rhone-alpes", "Fête des Lumières", "Lyon", 45.764, 4.836, 12, "début décembre", "Quatre soirs d'installations lumineuses, autour du 8 décembre."),
  e("bourgogne-franche-comte", "Percée du Vin Jaune", "Jura", 46.675, 5.556, 2, "début février", "La fête du vin jaune, dans un village différent chaque année."),
  e("bourgogne-franche-comte", "Les Eurockéennes", "Belfort", 47.642, 6.854, 7, "début juillet", "Quatre jours de concerts sur la presqu'île du Malsaucy.", ["2027-07-02", "2027-07-05"]),
  e("bourgogne-franche-comte", "Foire gastronomique", "Dijon", 47.317, 5.017, 11, "début novembre", "Produits, chefs et vins au parc des expositions."),
  e("bourgogne-franche-comte", "Vente des vins des Hospices", "Beaune", 47.024, 4.839, 11, "mi-novembre", "La vente aux enchères et les fêtes qui l'entourent, le troisième week-end du mois."),
  e("bretagne", "Vieilles Charrues", "Carhaix", 48.276, -3.573, 7, "mi-juillet", "Quatre jours de musique sur le site de Kerampuilh.", ["2027-07-15", "2027-07-18"]),
  e("bretagne", "Festival interceltique", "Lorient", 47.746, -3.366, 8, "début août", "Dix jours de musiques et de danses des pays celtes.", ["2027-07-30", "2027-08-08"]),
  e("bretagne", "La Route du Rock", "Saint-Malo", 48.647, -2.009, 8, "mi-août", "Rock indépendant au fort de Saint-Père."),
  e("bretagne", "Motocultor", "Carhaix", 48.276, -3.573, 8, "fin août", "Le festival metal de Carhaix.", ["2027-08-19", "2027-08-22"]),
  e("bretagne", "Trans Musicales", "Rennes", 48.112, -1.674, 12, "début décembre", "Les découvertes musicales de l'année, dans toute la ville."),
  e("centre-val-de-loire", "Printemps de Bourges", "Bourges", 47.083, 2.4, 4, "en avril", "Six jours de concerts pour ouvrir la saison des festivals.", ["2027-04-20", "2027-04-25"], "https://www.printemps-bourges.com"),
  e("centre-val-de-loire", "Festival des jardins", "Chaumont-sur-Loire", 47.481, 1.189, 4, "d'avril à novembre", "Des jardins créés chaque année pour le domaine de Chaumont."),
  e("centre-val-de-loire", "Fêtes de Jeanne d'Arc", "Orléans", 47.903, 1.904, 5, "début mai", "Défilés et spectacles autour du 8 mai."),
  e("centre-val-de-loire", "Chambord Live", "Chambord", 47.616, 1.517, 6, "fin juin", "Deux soirs de concerts devant le château.", ["2027-06-25", "2027-06-26"]),
  e("corse", "Jazz in Aiacciu", "Ajaccio", 41.919, 8.738, 7, "début juillet", "Quelques soirs de jazz dans la ville."),
  e("corse", "Festivoce", "Pigna", 42.6, 8.903, 7, "mi-juillet", "Voix et polyphonies dans un village de Balagne.", ["2027-07-15", "2027-07-19"]),
  e("corse", "Nuits de la guitare", "Patrimonio", 42.698, 9.362, 7, "fin juillet", "Une semaine de concerts au théâtre de verdure."),
  e("corse", "Porto Latino", "Saint-Florent", 42.681, 9.304, 8, "début août", "Musiques latines et variété au bord du golfe."),
  e("grand-est", "Foire aux vins d'Alsace", "Colmar", 48.081, 7.356, 7, "fin juillet", "Une dizaine de jours de vins et de concerts."),
  e("grand-est", "Cabaret vert", "Charleville-Mézières", 49.769, 4.725, 8, "en août", "Rock, électro et bande dessinée dans les Ardennes."),
  e("grand-est", "Nancy Jazz Pulsations", "Nancy", 48.684, 6.185, 10, "en octobre", "Jazz et musiques actuelles dans toute l'agglomération."),
  e("grand-est", "Marché de Noël", "Strasbourg", 48.584, 7.746, 12, "de fin novembre au 24 décembre", "L'un des plus anciens marchés de Noël d'Europe."),
  e("hauts-de-france", "Carnaval de Dunkerque", "Dunkerque", 51.033, 2.377, 2, "autour du Mardi gras", "Les Trois Joyeuses, du dimanche au Mardi gras.", ["2027-02-07", "2027-02-09"]),
  e("hauts-de-france", "Paris-Roubaix", "Roubaix", 50.694, 3.175, 4, "en avril", "L'arrivée de la course au vélodrome de Roubaix.", ["2027-04-11", "2027-04-11"]),
  e("hauts-de-france", "Main Square Festival", "Arras", 50.293, 2.782, 7, "début juillet", "Trois jours de concerts à la citadelle.", ["2027-07-02", "2027-07-04"], "https://mainsquarefestival.fr"),
  e("hauts-de-france", "Braderie de Lille", "Lille", 50.633, 3.059, 9, "début septembre", "Tout un week-end de brocante dans la ville. Le centre est fermé aux voitures."),
  e("ile-de-france", "Salon de l'agriculture", "Paris", 48.832, 2.288, 2, "fin février", "Neuf jours au parc des expositions de la porte de Versailles.", ["2027-02-27", "2027-03-07"], "https://www.salon-agriculture.com"),
  e("ile-de-france", "Marathon de Paris", "Paris", 48.873, 2.295, 4, "en avril", "Beaucoup de rues sont fermées ce dimanche-là.", ["2027-04-11", "2027-04-11"]),
  e("ile-de-france", "Roland-Garros", "Paris", 48.847, 2.249, 5, "fin mai", "Le tournoi de tennis, porte d'Auteuil.", ["2027-05-17", "2027-06-06"]),
  e("ile-de-france", "Salon du Bourget", "Le Bourget", 48.934, 2.436, 6, "en juin, une année sur deux", "Le salon international de l'aéronautique et de l'espace.", ["2027-06-14", "2027-06-20"]),
  e("ile-de-france", "Rock en Seine", "Saint-Cloud", 48.846, 2.203, 8, "fin août", "Le festival de fin d'été, au domaine de Saint-Cloud."),
  e("normandie", "Armada de Rouen", "Rouen", 49.443, 1.099, 6, "en juin, tous les quatre ans environ", "Les grands voiliers à quai, puis la parade sur la Seine le dernier jour.", ["2027-06-17", "2027-06-27"]),
  e("normandie", "Anniversaire du Débarquement", "Plages du Débarquement", 49.35, -.85, 6, "le 6 juin", "Cérémonies et rassemblements sur la côte.", ["2027-06-06", "2027-06-06"]),
  e("normandie", "Beauregard", "Hérouville-Saint-Clair", 49.211, -.307, 7, "début juillet", "Cinq jours de concerts au château de Beauregard, près de Caen.", ["2027-06-30", "2027-07-04"]),
  e("normandie", "Festival du cinéma américain", "Deauville", 49.357, .07, 9, "début septembre", "Films et invités sur les planches."),
  e("nouvelle-aquitaine", "Angoulême Bande Dessinée", "Angoulême", 45.65, .153, 1, "fin janvier", "Le nouveau rendez-vous de la bande dessinée.", ["2027-01-28", "2027-01-31"]),
  e("nouvelle-aquitaine", "Garorock", "Marmande", 44.504, .165, 6, "fin juin", "Rock, rap et électro au bord de la Garonne.", ["2027-06-25", "2027-06-27"]),
  e("nouvelle-aquitaine", "Bordeaux Fête le Vin", "Bordeaux", 44.84, -.581, 7, "en juillet, une année sur deux", "Dégustations et grands voiliers sur les quais.", ["2027-07-07", "2027-07-11"]),
  e("nouvelle-aquitaine", "Francofolies", "La Rochelle", 46.163, -1.152, 7, "mi-juillet", "La chanson francophone sur le vieux port.", ["2027-07-10", "2027-07-14"]),
  e("nouvelle-aquitaine", "Fêtes de Bayonne", "Bayonne", 43.493, -1.473, 7, "mi-juillet", "Cinq jours en rouge et blanc. Le centre est fermé aux voitures.", ["2027-07-14", "2027-07-18"]),
  e("occitanie", "Feria de Pentecôte", "Nîmes", 43.834, 4.36, 5, "à la Pentecôte", "La ville en fête autour des arènes."),
  e("occitanie", "Rio Loco", "Toulouse", 43.604, 1.444, 6, "en juin", "Musiques du monde à la Prairie des Filtres."),
  e("occitanie", "Festival de Carcassonne", "Carcassonne", 43.214, 2.352, 7, "en juillet", "Concerts au cœur de la cité médiévale."),
  e("occitanie", "Jazz in Marciac", "Marciac", 43.523, .161, 7, "de fin juillet à début août", "Le jazz dans un village du Gers, loin des gares : prévoyez le retour."),
  e("occitanie", "Pèlerinage du 15 août", "Lourdes", 43.1, -.05, 8, "mi-août", "Le temps fort de l'année au sanctuaire.", ["2027-08-15", "2027-08-15"]),
  e("pays-de-la-loire", "La Folle Journée", "Nantes", 47.213, -1.543, 1, "fin janvier", "Cinq jours de musique classique à la Cité des Congrès, face à la gare Sud.", ["2027-01-27", "2027-01-31"]),
  e("pays-de-la-loire", "24 Heures du Mans", "Le Mans", 47.95, .207, 6, "mi-juin", "La course d'endurance, du samedi au dimanche.", ["2027-06-09", "2027-06-13"], "https://www.24h-lemans.com"),
  e("pays-de-la-loire", "Hellfest", "Clisson", 47.087, -1.283, 6, "en juin", "Le festival metal de Clisson, à une trentaine de kilomètres de Nantes.", ["2027-06-17", "2027-06-20"]),
  e("pays-de-la-loire", "Le Voyage à Nantes", "Nantes", 47.217, -1.553, 7, "de juillet à début septembre", "Un parcours d'œuvres dans toute la ville."),
  e("provence-alpes-cote-d-azur", "Carnaval de Nice", "Nice", 43.703, 7.266, 2, "en février", "Corsos et batailles de fleurs.", ["2027-02-09", "2027-02-28"]),
  e("provence-alpes-cote-d-azur", "Fête du Citron", "Menton", 43.776, 7.504, 2, "en février", "Chars et jardins décorés d'agrumes.", ["2027-02-13", "2027-02-28"]),
  e("provence-alpes-cote-d-azur", "Festival de Cannes", "Cannes", 43.551, 7.013, 5, "en mai", "Le festival de cinéma, au Palais des Festivals.", ["2027-05-11", "2027-05-22"], "https://www.festival-cannes.com"),
  e("provence-alpes-cote-d-azur", "Festival d'Aix", "Aix-en-Provence", 43.528, 5.45, 7, "en juillet", "Opéras et concerts dans la vieille ville.", ["2027-07-01", "2027-07-20"]),
  e("provence-alpes-cote-d-azur", "Festival d'Avignon", "Avignon", 43.948, 4.809, 7, "en juillet", "Le théâtre dans toute la ville, du Palais des Papes aux petites salles."),
  e("provence-alpes-cote-d-azur", "Jazz à Juan", "Antibes", 43.568, 7.112, 7, "en juillet", "Des concerts sous les pins, face à la mer."),
];

/** Codes des aéroports (IATA), pour les données structurées et la recherche. */
export const IATA: Record<string, string> = {
  "aeroport-nantes-atlantique": "NTE", "aeroport-paris-charles-de-gaulle": "CDG", "aeroport-paris-orly": "ORY", "aeroport-lyon-saint-exupery": "LYS", "aeroport-bordeaux-merignac": "BOD", "aeroport-toulouse-blagnac": "TLS",
  "aeroport-marseille-provence": "MRS", "aeroport-nice-cote-d-azur": "NCE", "aeroport-de-rennes": "RNS", "aeroport-de-brest-bretagne": "BES", "aeroport-de-caen-carpiquet": "CFR", "aeroport-de-deauville-normandie": "DOL",
  "aeroport-de-lille": "LIL", "aeroport-de-paris-beauvais": "BVA", "aeroport-de-strasbourg": "SXB", "aeroport-de-bale-mulhouse": "MLH", "aeroport-metz-nancy-lorraine": "ETZ", "aeroport-de-dole-jura": "DLE", "aeroport-de-tours-val-de-loire": "TUF",
  "aeroport-grenoble-alpes-isere": "GNB", "aeroport-de-chambery": "CMF", "aeroport-clermont-ferrand-auvergne": "CFE", "aeroport-biarritz-pays-basque": "BIQ", "aeroport-la-rochelle-ile-de-re": "LRH", "aeroport-de-limoges": "LIG",
  "aeroport-pau-pyrenees": "PUF", "aeroport-bergerac-dordogne-perigord": "EGC", "aeroport-montpellier-mediterranee": "MPL", "aeroport-tarbes-lourdes-pyrenees": "LDE", "aeroport-de-carcassonne": "CCF", "aeroport-de-perpignan": "PGF",
  "aeroport-de-beziers": "BZR", "aeroport-de-nimes": "FNI", "aeroport-toulon-hyeres": "TLN", "aeroport-avignon-provence": "AVN", "aeroport-d-ajaccio-napoleon-bonaparte": "AJA", "aeroport-de-bastia-poretta": "BIA", "aeroport-de-calvi": "CLY", "aeroport-de-figari": "FSC",
};

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { ...o, timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`)).replace(/^1(?= |$)/, "1er");
/** Dates publiées et encore à venir, sinon le mois habituel. */
export const hasDates = (x: RegionEvent, today: string): x is RegionEvent & { start: string; end: string } => !!x.start && !!x.end && x.end >= today;
export function eventWhen(x: RegionEvent, today: string): string {
  if (!hasDates(x, today)) return x.usual.charAt(0).toUpperCase() + x.usual.slice(1);
  if (x.start === x.end) return fmt(x.start, { day: "numeric", month: "long", year: "numeric" });
  const same = x.start.slice(0, 7) === x.end.slice(0, 7);
  return `Du ${fmt(x.start, same ? { day: "numeric" } : { day: "numeric", month: "long" })} au ${fmt(x.end, { day: "numeric", month: "long", year: "numeric" })}`;
}
/** Prochaine occurrence, pour l'ordre d'affichage. */
function next(x: RegionEvent, today: string): string {
  if (hasDates(x, today)) return x.start < today ? today : x.start;
  const [y, m, d] = today.split("-").map(Number) as [number, number, number];
  const day = Number(/(\d+) \S+$/.exec(x.usual)?.[1] ?? { début: 10, mi: 20 }[/^(?:de |d')?(début|mi)/.exec(x.usual)?.[1] ?? ""] ?? 28);
  // Une édition datée déjà passée revient l'année suivante.
  const past = x.month < m || (x.month === m && day < d) || (!!x.end && x.end < today && Number(x.end.slice(0, 4)) === y);
  return `${past ? y + 1 : y}-${String(x.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
export const upcoming = (list: readonly RegionEvent[], today: string): RegionEvent[] => [...list].sort((a, b) => next(a, today).localeCompare(next(b, today)));
export const eventsOf = (slug: string, today: string) => upcoming(EVENTS.filter((x) => x.region === slug), today);

const lower = (h: Hub) => h.name.replace(/^(Aéroport|Gare)/, (m) => m.toLowerCase());
const join = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : l[0] ?? "");
const short = (h: Hub) => /^Gare d(u|es) /.test(h.name) ? h.cityName : h.name.replace(/^(Aéroport|Gare) (de l'|de la |d'|du |des |de )?/, "").replace(/^./, (c) => c.toUpperCase());

export type RegionHub = Hub & { note: string };
/** Gares et aéroports, avec une distance calculée : jamais une durée inventée. */
export function regionHubs(r: Region): { airports: RegionHub[]; stations: RegionHub[] } {
  const all = hubsOfRegion(r), stations = all.filter((h) => h.kind === "gare");
  const near = (h: Hub) => [...stations].sort((a, b) => crowKm(h, a) - crowKm(h, b))[0];
  return {
    airports: all.filter((h) => h.kind === "aeroport").map((h) => {
      const s = near(h), km = s ? crowKm(h, s) : Infinity;
      // Grande gare trop loin : la gare du département la plus proche parle davantage (Pau, Bergerac…).
      const local = km > 25 ? r.departments.flatMap((c) => DEPARTMENT_DATA[c]!.stations.map(([name, lat, lon]) => ({ name, km: crowKm(h, { lat, lon }) }))).sort((a, b) => a.km - b.km)[0] : null;
      const where = local && local.km < km ? `à ${local.km} km de la gare de ${local.name}` : s ? `à ${km} km de la ${lower(s)}` : null;
      return { ...h, note: [IATA[h.slug], where ? `${where}, à vol d'oiseau` : h.cityName].filter(Boolean).join(", ") };
    }),
    stations: stations.map((h) => ({ ...h, note: h.name.includes(h.cityName) || h.name.includes(h.cityName.replace(/^Le /, "")) ? "" : h.cityName })),
  };
}

export function regionFaq(r: Region, drivers: number, today: string, orders = false): Faq[] {
  const { airports, stations } = regionHubs(r), top = eventsOf(r.slug, today).find((x) => hasDates(x, today)) ?? eventsOf(r.slug, today)[0]!;
  return [
    { question: `Que voir ${r.inName} ?`, answer: REGION_LIFE[r.slug]!.visit },
    { question: `Quand y a-t-il le plus de monde ${r.inName} ?`, answer: REGION_LIFE[r.slug]!.season },
    { question: `Où se rend-on pour le travail ${r.inName} ?`, answer: REGION_LIFE[r.slug]!.work },
    { question: `Quels sont les principaux aéroports ${r.inName} ?`, answer: `${airports.length > 1 ? "Les principaux : " : "Le principal : "}${join(airports.map((h) => `${lower(h)} (${h.note})`))}.` },
    { question: `Quelles sont les principales gares ${r.inName} ?`, answer: `${join(stations.map(short))}. Indiquez le nom complet de la gare dans votre demande, et l'heure d'arrivée du train.` },
    { question: `Peut-on réserver un chauffeur VTC ${r.inName} avec Relais VTC ?`, answer: drivers > 0 ? `Oui : ${drivers > 1 ? `${drivers} chauffeurs y sont réservables` : "un chauffeur y est réservable"} aujourd'hui. Vous voyez le prix avant d'envoyer votre demande. Si le chauffeur est libre, la course est confirmée aussitôt.` : orders ? ORDER_ANSWER : "Pas encore : aucun chauffeur n'y est réservable aujourd'hui. Cette page change dès qu'un chauffeur vérifié rejoint la région." },
    { question: `Comment prévoir un VTC pour « ${top.name} » (${top.city}) ?`, answer: `${eventWhen(top, today)}${hasDates(top, today) ? "" : " en général"}. Réservez l'aller et le retour à l'avance, avec l'adresse exacte et une heure de retour. Un VTC ne se prend pas dans la rue, et les accès sont souvent modifiés les jours d'événement.` },
  ];
}

export type PlaceItem = { label: string; detail: string; href: string; key: string };
/** Tout ce que la recherche de l'accueil sait trouver : régions, aéroports, gares, événements. */
export function searchItems(): PlaceItem[] {
  const clean = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return REGIONS.flatMap((r) => [
    { label: r.name, detail: "Région", href: regionPath(r.slug), key: clean(r.name) },
    ...hubsOfRegion(r).map((h) => ({ label: h.name, detail: r.name, href: `${regionPath(r.slug)}#${h.slug}`, key: clean(`${h.name} ${h.cityName} ${IATA[h.slug] ?? ""}`) })),
    ...r.departments.map((c) => departmentByCode(c)!).map((d) => ({ label: d.name, detail: `Département, ${d.code}`, href: `/chauffeurs/departement/${d.slug}`, key: clean(`${d.name} ${d.code} ${DEPARTMENT_DATA[d.code]!.towns.map(([t]) => t).join(" ")}`) })),
    ...CITIES.filter((c) => r.departments.includes(c.department) && CITY_PROFILES[c.slug]).map((c) => ({ label: c.name, detail: `Ville, ${departmentByCode(c.department)!.name}`, href: `/chauffeurs/${c.slug}`, key: clean(c.name) })),
    ...EVENTS.filter((x) => x.region === r.slug).map((x) => ({ label: x.name, detail: `Événement, ${x.city}`, href: `${regionPath(r.slug)}#evenements`, key: clean(`${x.name} ${x.city}`) })),
  ]);
}
