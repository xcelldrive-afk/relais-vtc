/**
 * Départements de France métropolitaine et grandes villes de l'annuaire.
 * Une entrée ici n'ouvre aucune page : une page n'existe que si un chauffeur réservable y travaille.
 */
export type Department = { code: string; slug: string; name: string; /** « en Loire-Atlantique », « dans le Rhône ». */ inName: string };
export type City = { slug: string; name: string; department: string };

/** Nom → lien : minuscules, sans accents, mots séparés par des tirets (« Saint Herblain » = « saint-herblain »). */
export function placeSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Code, nom, préposition, puis villes : la préfecture d'abord. */
const DATA: readonly (readonly [string, string, string, string])[] = [
  ["01", "Ain", "dans l'", "Bourg-en-Bresse"],
  ["02", "Aisne", "dans l'", "Laon,Saint-Quentin"],
  ["03", "Allier", "dans l'", "Moulins,Montluçon,Vichy"],
  ["04", "Alpes-de-Haute-Provence", "dans les ", "Digne-les-Bains"],
  ["05", "Hautes-Alpes", "dans les ", "Gap"],
  ["06", "Alpes-Maritimes", "dans les ", "Nice,Antibes,Cannes,Grasse"],
  ["07", "Ardèche", "en ", "Privas"],
  ["08", "Ardennes", "dans les ", "Charleville-Mézières"],
  ["09", "Ariège", "en ", "Foix"],
  ["10", "Aube", "dans l'", "Troyes"],
  ["11", "Aude", "dans l'", "Carcassonne,Narbonne"],
  ["12", "Aveyron", "en ", "Rodez"],
  ["13", "Bouches-du-Rhône", "dans les ", "Marseille,Aix-en-Provence,Arles"],
  ["14", "Calvados", "dans le ", "Caen,Deauville"],
  ["15", "Cantal", "dans le ", "Aurillac"],
  ["16", "Charente", "en ", "Angoulême"],
  ["17", "Charente-Maritime", "en ", "La Rochelle,Royan"],
  ["18", "Cher", "dans le ", "Bourges,Vierzon"],
  ["19", "Corrèze", "en ", "Tulle,Brive-la-Gaillarde"],
  ["2A", "Corse-du-Sud", "en ", "Ajaccio,Porto-Vecchio,Figari"],
  ["2B", "Haute-Corse", "en ", "Bastia,Calvi"],
  ["21", "Côte-d'Or", "en ", "Dijon"],
  ["22", "Côtes-d'Armor", "dans les ", "Saint-Brieuc,Dinan"],
  ["23", "Creuse", "dans la ", "Guéret"],
  ["24", "Dordogne", "en ", "Périgueux,Bergerac"],
  ["25", "Doubs", "dans le ", "Besançon,Montbéliard"],
  ["26", "Drôme", "dans la ", "Valence"],
  ["27", "Eure", "dans l'", "Évreux"],
  ["28", "Eure-et-Loir", "en ", "Chartres,Dreux"],
  ["29", "Finistère", "dans le ", "Quimper,Brest"],
  ["30", "Gard", "dans le ", "Nîmes"],
  ["31", "Haute-Garonne", "en ", "Toulouse"],
  ["32", "Gers", "dans le ", "Auch"],
  ["33", "Gironde", "en ", "Bordeaux,Arcachon"],
  ["34", "Hérault", "dans l'", "Montpellier,Béziers,Sète"],
  ["35", "Ille-et-Vilaine", "en ", "Rennes,Dinard,Saint-Malo"],
  ["36", "Indre", "dans l'", "Châteauroux"],
  ["37", "Indre-et-Loire", "en ", "Tours"],
  ["38", "Isère", "en ", "Grenoble,Vienne"],
  ["39", "Jura", "dans le ", "Lons-le-Saunier,Dole"],
  ["40", "Landes", "dans les ", "Mont-de-Marsan"],
  ["41", "Loir-et-Cher", "dans le ", "Blois"],
  ["42", "Loire", "dans la ", "Saint-Étienne,Roanne"],
  ["43", "Haute-Loire", "en ", "Le Puy-en-Velay"],
  ["44", "Loire-Atlantique", "en ", "Nantes,Ancenis-Saint-Géréon,Châteaubriant,La Baule-Escoublac,Pornic,Rezé,Saint-Herblain,Saint-Nazaire"],
  ["45", "Loiret", "dans le ", "Orléans"],
  ["46", "Lot", "dans le ", "Cahors"],
  ["47", "Lot-et-Garonne", "dans le ", "Agen"],
  ["48", "Lozère", "en ", "Mende"],
  ["49", "Maine-et-Loire", "en ", "Angers,Cholet,Saumur"],
  ["50", "Manche", "dans la ", "Saint-Lô,Cherbourg-en-Cotentin"],
  ["51", "Marne", "dans la ", "Châlons-en-Champagne,Reims"],
  ["52", "Haute-Marne", "en ", "Chaumont"],
  ["53", "Mayenne", "en ", "Laval"],
  ["54", "Meurthe-et-Moselle", "en ", "Nancy"],
  ["55", "Meuse", "dans la ", "Bar-le-Duc"],
  ["56", "Morbihan", "dans le ", "Vannes,Lorient"],
  ["57", "Moselle", "en ", "Metz,Thionville"],
  ["58", "Nièvre", "dans la ", "Nevers"],
  ["59", "Nord", "dans le ", "Lille,Dunkerque,Roubaix,Tourcoing,Valenciennes"],
  ["60", "Oise", "dans l'", "Beauvais,Compiègne"],
  ["61", "Orne", "dans l'", "Alençon"],
  ["62", "Pas-de-Calais", "dans le ", "Arras,Boulogne-sur-Mer,Calais"],
  ["63", "Puy-de-Dôme", "dans le ", "Clermont-Ferrand"],
  ["64", "Pyrénées-Atlantiques", "dans les ", "Pau,Bayonne,Biarritz"],
  ["65", "Hautes-Pyrénées", "dans les ", "Tarbes,Lourdes"],
  ["66", "Pyrénées-Orientales", "dans les ", "Perpignan"],
  ["67", "Bas-Rhin", "dans le ", "Strasbourg"],
  ["68", "Haut-Rhin", "dans le ", "Colmar,Mulhouse"],
  ["69", "Rhône", "dans le ", "Lyon,Villeurbanne"],
  ["70", "Haute-Saône", "en ", "Vesoul"],
  ["71", "Saône-et-Loire", "en ", "Mâcon,Chalon-sur-Saône,Le Creusot"],
  ["72", "Sarthe", "dans la ", "Le Mans"],
  ["73", "Savoie", "en ", "Chambéry,Moûtiers"],
  ["74", "Haute-Savoie", "en ", "Annecy,Annemasse,Chamonix-Mont-Blanc"],
  ["75", "Paris", "à ", "Paris"],
  ["76", "Seine-Maritime", "en ", "Rouen,Dieppe,Le Havre"],
  ["77", "Seine-et-Marne", "en ", "Melun,Meaux,Chessy"],
  ["78", "Yvelines", "dans les ", "Versailles"],
  ["79", "Deux-Sèvres", "dans les ", "Niort"],
  ["80", "Somme", "dans la ", "Amiens"],
  ["81", "Tarn", "dans le ", "Albi"],
  ["82", "Tarn-et-Garonne", "dans le ", "Montauban"],
  ["83", "Var", "dans le ", "Toulon,Fréjus,Saint-Tropez"],
  ["84", "Vaucluse", "dans le ", "Avignon"],
  ["85", "Vendée", "en ", "La Roche-sur-Yon,Les Sables-d'Olonne"],
  ["86", "Vienne", "dans la ", "Poitiers,Châtellerault"],
  ["87", "Haute-Vienne", "en ", "Limoges"],
  ["88", "Vosges", "dans les ", "Épinal"],
  ["89", "Yonne", "dans l'", "Auxerre,Sens"],
  ["90", "Territoire de Belfort", "dans le ", "Belfort"],
  ["91", "Essonne", "en ", "Évry-Courcouronnes,Massy"],
  ["92", "Hauts-de-Seine", "dans les ", "Nanterre,Boulogne-Billancourt"],
  ["93", "Seine-Saint-Denis", "en ", "Bobigny,Montreuil,Saint-Denis"],
  ["94", "Val-de-Marne", "dans le ", "Créteil"],
  ["95", "Val-d'Oise", "dans le ", "Cergy,Argenteuil,Roissy-en-France"],
];

export const DEPARTMENTS: readonly Department[] = DATA.map(([code, name, prefix]) => ({ code, slug: placeSlug(name), name, inName: prefix + name }));
export const CITIES: readonly City[] = DATA.flatMap(([department, , , cities]) => cities.split(",").map((name) => ({ slug: placeSlug(name), name, department })));

const byCode = new Map(DEPARTMENTS.map((d) => [d.code, d])), bySlug = new Map(DEPARTMENTS.map((d) => [d.slug, d])), cities = new Map(CITIES.map((c) => [c.slug, c]));
export const departmentByCode = (code: string | null | undefined): Department | null => byCode.get(code ?? "") ?? null;
export const departmentBySlug = (slug: string): Department | null => bySlug.get(slug) ?? null;
export const cityBySlug = (slug: string): City | null => cities.get(slug) ?? null;
/** Au plus six villes par chauffeur : l'annuaire reste honnête. Même limite en base (0091). */
export const MAX_CITIES = 6;
