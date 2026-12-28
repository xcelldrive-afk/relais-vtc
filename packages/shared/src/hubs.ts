/**
 * Aéroports et gares pour les pages « VTC <lieu> » de l'annuaire et le formulaire de réservation (?vers= / ?depuis=).
 * Coordonnées publiques de l'entrée principale (à quelques centaines de mètres près) ; aucune distance ni prix ici.
 * Une page n'est publiée que si la ville rattachée a au moins un chauffeur dans l'annuaire.
 */
export type HubKind = "aeroport" | "gare";

export type Hub = { slug: string; name: string; kind: HubKind; citySlug: string; cityName: string; lat: number; lon: number };

export const TRANSPORT_HUBS: readonly Hub[] = [
  { slug: "aeroport-nantes-atlantique", name: "Aéroport Nantes Atlantique", kind: "aeroport", citySlug: "nantes", cityName: "Nantes", lat: 47.1532, lon: -1.6078 },
  { slug: "gare-de-nantes", name: "Gare de Nantes", kind: "gare", citySlug: "nantes", cityName: "Nantes", lat: 47.2173, lon: -1.5418 },
  { slug: "aeroport-paris-charles-de-gaulle", name: "Aéroport Paris-Charles-de-Gaulle", kind: "aeroport", citySlug: "paris", cityName: "Paris", lat: 49.0097, lon: 2.5479 },
  { slug: "aeroport-paris-orly", name: "Aéroport Paris-Orly", kind: "aeroport", citySlug: "paris", cityName: "Paris", lat: 48.7262, lon: 2.3652 },
  { slug: "gare-de-lyon-paris", name: "Gare de Lyon (Paris)", kind: "gare", citySlug: "paris", cityName: "Paris", lat: 48.8443, lon: 2.3744 },
  { slug: "gare-montparnasse", name: "Gare Montparnasse (Paris)", kind: "gare", citySlug: "paris", cityName: "Paris", lat: 48.8412, lon: 2.32 },
  { slug: "aeroport-lyon-saint-exupery", name: "Aéroport Lyon-Saint-Exupéry", kind: "aeroport", citySlug: "lyon", cityName: "Lyon", lat: 45.7256, lon: 5.0811 },
  { slug: "gare-lyon-part-dieu", name: "Gare de Lyon-Part-Dieu", kind: "gare", citySlug: "lyon", cityName: "Lyon", lat: 45.7606, lon: 4.8594 },
  { slug: "aeroport-bordeaux-merignac", name: "Aéroport de Bordeaux-Mérignac", kind: "aeroport", citySlug: "bordeaux", cityName: "Bordeaux", lat: 44.8283, lon: -0.7156 },
  { slug: "gare-bordeaux-saint-jean", name: "Gare de Bordeaux-Saint-Jean", kind: "gare", citySlug: "bordeaux", cityName: "Bordeaux", lat: 44.8258, lon: -0.5562 },
  { slug: "aeroport-toulouse-blagnac", name: "Aéroport Toulouse-Blagnac", kind: "aeroport", citySlug: "toulouse", cityName: "Toulouse", lat: 43.6293, lon: 1.3638 },
  { slug: "aeroport-marseille-provence", name: "Aéroport Marseille-Provence", kind: "aeroport", citySlug: "marseille", cityName: "Marseille", lat: 43.4393, lon: 5.2214 },
  { slug: "gare-marseille-saint-charles", name: "Gare de Marseille-Saint-Charles", kind: "gare", citySlug: "marseille", cityName: "Marseille", lat: 43.3027, lon: 5.3806 },
  { slug: "aeroport-nice-cote-d-azur", name: "Aéroport Nice-Côte d'Azur", kind: "aeroport", citySlug: "nice", cityName: "Nice", lat: 43.6584, lon: 7.2159 },
  // Aéroports avec des vols réguliers (OurAirports, domaine public) et principales gares (coordonnées contrôlées avec Trainline Stations), 27/12/2026.
  { slug: "aeroport-de-rennes", name: "Aéroport de Rennes", kind: "aeroport", citySlug: "rennes", cityName: "Rennes", lat: 48.0695, lon: -1.7348 },
  { slug: "aeroport-de-brest-bretagne", name: "Aéroport de Brest Bretagne", kind: "aeroport", citySlug: "brest", cityName: "Brest", lat: 48.4479, lon: -4.4185 },
  { slug: "aeroport-de-caen-carpiquet", name: "Aéroport de Caen-Carpiquet", kind: "aeroport", citySlug: "caen", cityName: "Caen", lat: 49.1768, lon: -0.4549 },
  { slug: "aeroport-de-deauville-normandie", name: "Aéroport de Deauville-Normandie", kind: "aeroport", citySlug: "deauville", cityName: "Deauville", lat: 49.3652, lon: 0.1545 },
  { slug: "aeroport-de-lille", name: "Aéroport de Lille", kind: "aeroport", citySlug: "lille", cityName: "Lille", lat: 50.5666, lon: 3.1024 },
  { slug: "aeroport-de-paris-beauvais", name: "Aéroport de Paris-Beauvais", kind: "aeroport", citySlug: "beauvais", cityName: "Beauvais", lat: 49.4544, lon: 2.1128 },
  { slug: "aeroport-de-strasbourg", name: "Aéroport de Strasbourg", kind: "aeroport", citySlug: "strasbourg", cityName: "Strasbourg", lat: 48.5383, lon: 7.6282 },
  { slug: "aeroport-de-bale-mulhouse", name: "Aéroport de Bâle-Mulhouse", kind: "aeroport", citySlug: "mulhouse", cityName: "Mulhouse", lat: 47.6007, lon: 7.5211 },
  { slug: "aeroport-metz-nancy-lorraine", name: "Aéroport Metz-Nancy-Lorraine", kind: "aeroport", citySlug: "metz", cityName: "Metz", lat: 48.9821, lon: 6.2513 },
  { slug: "aeroport-de-dole-jura", name: "Aéroport de Dole-Jura", kind: "aeroport", citySlug: "dole", cityName: "Dole", lat: 47.0390, lon: 5.4276 },
  { slug: "aeroport-de-tours-val-de-loire", name: "Aéroport de Tours Val de Loire", kind: "aeroport", citySlug: "tours", cityName: "Tours", lat: 47.4322, lon: 0.7276 },
  { slug: "aeroport-grenoble-alpes-isere", name: "Aéroport Grenoble Alpes Isère", kind: "aeroport", citySlug: "grenoble", cityName: "Grenoble", lat: 45.3629, lon: 5.3294 },
  { slug: "aeroport-de-chambery", name: "Aéroport de Chambéry", kind: "aeroport", citySlug: "chambery", cityName: "Chambéry", lat: 45.6381, lon: 5.8802 },
  { slug: "aeroport-clermont-ferrand-auvergne", name: "Aéroport Clermont-Ferrand Auvergne", kind: "aeroport", citySlug: "clermont-ferrand", cityName: "Clermont-Ferrand", lat: 45.7867, lon: 3.1692 },
  { slug: "aeroport-biarritz-pays-basque", name: "Aéroport Biarritz Pays Basque", kind: "aeroport", citySlug: "biarritz", cityName: "Biarritz", lat: 43.4684, lon: -1.5232 },
  { slug: "aeroport-la-rochelle-ile-de-re", name: "Aéroport La Rochelle-Île de Ré", kind: "aeroport", citySlug: "la-rochelle", cityName: "La Rochelle", lat: 46.1792, lon: -1.1953 },
  { slug: "aeroport-de-limoges", name: "Aéroport de Limoges", kind: "aeroport", citySlug: "limoges", cityName: "Limoges", lat: 45.8628, lon: 1.1794 },
  { slug: "aeroport-pau-pyrenees", name: "Aéroport Pau Pyrénées", kind: "aeroport", citySlug: "pau", cityName: "Pau", lat: 43.3800, lon: -0.4186 },
  { slug: "aeroport-bergerac-dordogne-perigord", name: "Aéroport Bergerac Dordogne Périgord", kind: "aeroport", citySlug: "bergerac", cityName: "Bergerac", lat: 44.8253, lon: 0.5186 },
  { slug: "aeroport-montpellier-mediterranee", name: "Aéroport Montpellier Méditerranée", kind: "aeroport", citySlug: "montpellier", cityName: "Montpellier", lat: 43.5762, lon: 3.9630 },
  { slug: "aeroport-tarbes-lourdes-pyrenees", name: "Aéroport Tarbes-Lourdes-Pyrénées", kind: "aeroport", citySlug: "tarbes", cityName: "Tarbes", lat: 43.1787, lon: -0.0064 },
  { slug: "aeroport-de-carcassonne", name: "Aéroport de Carcassonne", kind: "aeroport", citySlug: "carcassonne", cityName: "Carcassonne", lat: 43.2160, lon: 2.3063 },
  { slug: "aeroport-de-perpignan", name: "Aéroport de Perpignan", kind: "aeroport", citySlug: "perpignan", cityName: "Perpignan", lat: 42.7404, lon: 2.8707 },
  { slug: "aeroport-de-beziers", name: "Aéroport de Béziers", kind: "aeroport", citySlug: "beziers", cityName: "Béziers", lat: 43.3235, lon: 3.3539 },
  { slug: "aeroport-de-nimes", name: "Aéroport de Nîmes", kind: "aeroport", citySlug: "nimes", cityName: "Nîmes", lat: 43.7574, lon: 4.4164 },
  { slug: "aeroport-toulon-hyeres", name: "Aéroport Toulon-Hyères", kind: "aeroport", citySlug: "toulon", cityName: "Toulon", lat: 43.0973, lon: 6.1460 },
  { slug: "aeroport-avignon-provence", name: "Aéroport Avignon-Provence", kind: "aeroport", citySlug: "avignon", cityName: "Avignon", lat: 43.9073, lon: 4.9018 },
  { slug: "aeroport-d-ajaccio-napoleon-bonaparte", name: "Aéroport d'Ajaccio Napoléon Bonaparte", kind: "aeroport", citySlug: "ajaccio", cityName: "Ajaccio", lat: 41.9236, lon: 8.8029 },
  { slug: "aeroport-de-bastia-poretta", name: "Aéroport de Bastia-Poretta", kind: "aeroport", citySlug: "bastia", cityName: "Bastia", lat: 42.5527, lon: 9.4837 },
  { slug: "aeroport-de-calvi", name: "Aéroport de Calvi", kind: "aeroport", citySlug: "calvi", cityName: "Calvi", lat: 42.5304, lon: 8.7930 },
  { slug: "aeroport-de-figari", name: "Aéroport de Figari", kind: "aeroport", citySlug: "figari", cityName: "Figari", lat: 41.5018, lon: 9.0971 },
  { slug: "gare-d-angers-saint-laud", name: "Gare d'Angers-Saint-Laud", kind: "gare", citySlug: "angers", cityName: "Angers", lat: 47.4646, lon: -0.5568 },
  { slug: "gare-du-mans", name: "Gare du Mans", kind: "gare", citySlug: "le-mans", cityName: "Le Mans", lat: 47.9950, lon: 0.1901 },
  { slug: "gare-de-saint-nazaire", name: "Gare de Saint-Nazaire", kind: "gare", citySlug: "saint-nazaire", cityName: "Saint-Nazaire", lat: 47.2864, lon: -2.2110 },
  { slug: "gare-de-la-baule-escoublac", name: "Gare de La Baule-Escoublac", kind: "gare", citySlug: "la-baule-escoublac", cityName: "La Baule-Escoublac", lat: 47.2885, lon: -2.3891 },
  { slug: "gare-de-la-roche-sur-yon", name: "Gare de La Roche-sur-Yon", kind: "gare", citySlug: "la-roche-sur-yon", cityName: "La Roche-sur-Yon", lat: 46.6720, lon: -1.4360 },
  { slug: "gare-des-sables-d-olonne", name: "Gare des Sables-d'Olonne", kind: "gare", citySlug: "les-sables-d-olonne", cityName: "Les Sables-d'Olonne", lat: 46.5000, lon: -1.7810 },
  { slug: "gare-de-rennes", name: "Gare de Rennes", kind: "gare", citySlug: "rennes", cityName: "Rennes", lat: 48.1035, lon: -1.6727 },
  { slug: "gare-de-brest", name: "Gare de Brest", kind: "gare", citySlug: "brest", cityName: "Brest", lat: 48.3881, lon: -4.4789 },
  { slug: "gare-de-saint-malo", name: "Gare de Saint-Malo", kind: "gare", citySlug: "saint-malo", cityName: "Saint-Malo", lat: 48.6468, lon: -2.0041 },
  { slug: "gare-de-quimper", name: "Gare de Quimper", kind: "gare", citySlug: "quimper", cityName: "Quimper", lat: 47.9944, lon: -4.0921 },
  { slug: "gare-de-lorient", name: "Gare de Lorient", kind: "gare", citySlug: "lorient", cityName: "Lorient", lat: 47.7555, lon: -3.3662 },
  { slug: "gare-de-vannes", name: "Gare de Vannes", kind: "gare", citySlug: "vannes", cityName: "Vannes", lat: 47.6651, lon: -2.7524 },
  { slug: "gare-de-rouen-rive-droite", name: "Gare de Rouen-Rive-Droite", kind: "gare", citySlug: "rouen", cityName: "Rouen", lat: 49.4487, lon: 1.0941 },
  { slug: "gare-de-caen", name: "Gare de Caen", kind: "gare", citySlug: "caen", cityName: "Caen", lat: 49.1763, lon: -0.3476 },
  { slug: "gare-du-havre", name: "Gare du Havre", kind: "gare", citySlug: "le-havre", cityName: "Le Havre", lat: 49.4929, lon: 0.1257 },
  { slug: "gare-de-trouville-deauville", name: "Gare de Trouville-Deauville", kind: "gare", citySlug: "deauville", cityName: "Deauville", lat: 49.3600, lon: 0.0842 },
  { slug: "gare-de-cherbourg", name: "Gare de Cherbourg", kind: "gare", citySlug: "cherbourg-en-cotentin", cityName: "Cherbourg-en-Cotentin", lat: 49.6335, lon: -1.6215 },
  { slug: "gare-de-lille-europe", name: "Gare de Lille-Europe", kind: "gare", citySlug: "lille", cityName: "Lille", lat: 50.6392, lon: 3.0758 },
  { slug: "gare-de-lille-flandres", name: "Gare de Lille-Flandres", kind: "gare", citySlug: "lille", cityName: "Lille", lat: 50.6365, lon: 3.0699 },
  { slug: "gare-d-arras", name: "Gare d'Arras", kind: "gare", citySlug: "arras", cityName: "Arras", lat: 50.2866, lon: 2.7819 },
  { slug: "gare-d-amiens", name: "Gare d'Amiens", kind: "gare", citySlug: "amiens", cityName: "Amiens", lat: 49.8907, lon: 2.3126 },
  { slug: "gare-tgv-haute-picardie", name: "Gare TGV Haute-Picardie", kind: "gare", citySlug: "amiens", cityName: "Amiens", lat: 49.8611, lon: 2.8323 },
  { slug: "gare-du-nord-paris", name: "Gare du Nord (Paris)", kind: "gare", citySlug: "paris", cityName: "Paris", lat: 48.8801, lon: 2.3552 },
  { slug: "gare-de-l-est-paris", name: "Gare de l'Est (Paris)", kind: "gare", citySlug: "paris", cityName: "Paris", lat: 48.8768, lon: 2.3592 },
  { slug: "gare-d-austerlitz-paris", name: "Gare d'Austerlitz (Paris)", kind: "gare", citySlug: "paris", cityName: "Paris", lat: 48.8422, lon: 2.3649 },
  { slug: "gare-saint-lazare-paris", name: "Gare Saint-Lazare (Paris)", kind: "gare", citySlug: "paris", cityName: "Paris", lat: 48.8762, lon: 2.3253 },
  { slug: "gare-de-marne-la-vallee-chessy", name: "Gare de Marne-la-Vallée Chessy", kind: "gare", citySlug: "chessy", cityName: "Chessy", lat: 48.8699, lon: 2.7827 },
  { slug: "gare-de-massy-tgv", name: "Gare de Massy TGV", kind: "gare", citySlug: "massy", cityName: "Massy", lat: 48.7257, lon: 2.2613 },
  { slug: "gare-de-strasbourg", name: "Gare de Strasbourg", kind: "gare", citySlug: "strasbourg", cityName: "Strasbourg", lat: 48.5849, lon: 7.7346 },
  { slug: "gare-de-colmar", name: "Gare de Colmar", kind: "gare", citySlug: "colmar", cityName: "Colmar", lat: 48.0732, lon: 7.3470 },
  { slug: "gare-de-mulhouse", name: "Gare de Mulhouse", kind: "gare", citySlug: "mulhouse", cityName: "Mulhouse", lat: 47.7422, lon: 7.3424 },
  { slug: "gare-de-metz", name: "Gare de Metz", kind: "gare", citySlug: "metz", cityName: "Metz", lat: 49.1095, lon: 6.1766 },
  { slug: "gare-de-nancy", name: "Gare de Nancy", kind: "gare", citySlug: "nancy", cityName: "Nancy", lat: 48.6898, lon: 6.1746 },
  { slug: "gare-champagne-ardenne-tgv", name: "Gare Champagne-Ardenne TGV", kind: "gare", citySlug: "reims", cityName: "Reims", lat: 49.2148, lon: 3.9946 },
  { slug: "gare-de-dijon", name: "Gare de Dijon", kind: "gare", citySlug: "dijon", cityName: "Dijon", lat: 47.3233, lon: 5.0272 },
  { slug: "gare-de-besancon-franche-comte-tgv", name: "Gare de Besançon Franche-Comté TGV", kind: "gare", citySlug: "besancon", cityName: "Besançon", lat: 47.3073, lon: 5.9532 },
  { slug: "gare-du-creusot-tgv", name: "Gare du Creusot TGV", kind: "gare", citySlug: "le-creusot", cityName: "Le Creusot", lat: 46.7653, lon: 4.4995 },
  { slug: "gare-de-macon-loche-tgv", name: "Gare de Mâcon-Loché TGV", kind: "gare", citySlug: "macon", cityName: "Mâcon", lat: 46.2829, lon: 4.7789 },
  { slug: "gare-de-tours", name: "Gare de Tours", kind: "gare", citySlug: "tours", cityName: "Tours", lat: 47.3897, lon: 0.6937 },
  { slug: "gare-de-saint-pierre-des-corps", name: "Gare de Saint-Pierre-des-Corps", kind: "gare", citySlug: "tours", cityName: "Tours", lat: 47.3860, lon: 0.7236 },
  { slug: "gare-des-aubrais-orleans", name: "Gare des Aubrais-Orléans", kind: "gare", citySlug: "orleans", cityName: "Orléans", lat: 47.9268, lon: 1.9066 },
  { slug: "gare-de-bourges", name: "Gare de Bourges", kind: "gare", citySlug: "bourges", cityName: "Bourges", lat: 47.0941, lon: 2.3943 },
  { slug: "gare-de-blois", name: "Gare de Blois", kind: "gare", citySlug: "blois", cityName: "Blois", lat: 47.5854, lon: 1.3238 },
  { slug: "gare-de-lyon-perrache", name: "Gare de Lyon-Perrache", kind: "gare", citySlug: "lyon", cityName: "Lyon", lat: 45.7484, lon: 4.8257 },
  { slug: "gare-de-grenoble", name: "Gare de Grenoble", kind: "gare", citySlug: "grenoble", cityName: "Grenoble", lat: 45.1914, lon: 5.7146 },
  { slug: "gare-d-annecy", name: "Gare d'Annecy", kind: "gare", citySlug: "annecy", cityName: "Annecy", lat: 45.9019, lon: 6.1218 },
  { slug: "gare-de-chambery", name: "Gare de Chambéry", kind: "gare", citySlug: "chambery", cityName: "Chambéry", lat: 45.5665, lon: 5.9207 },
  { slug: "gare-de-valence-tgv", name: "Gare de Valence TGV", kind: "gare", citySlug: "valence", cityName: "Valence", lat: 44.9915, lon: 4.9787 },
  { slug: "gare-de-clermont-ferrand", name: "Gare de Clermont-Ferrand", kind: "gare", citySlug: "clermont-ferrand", cityName: "Clermont-Ferrand", lat: 45.7789, lon: 3.1005 },
  { slug: "gare-de-moutiers", name: "Gare de Moûtiers", kind: "gare", citySlug: "moutiers", cityName: "Moûtiers", lat: 45.4848, lon: 6.5304 },
  { slug: "gare-de-la-rochelle", name: "Gare de La Rochelle", kind: "gare", citySlug: "la-rochelle", cityName: "La Rochelle", lat: 46.1525, lon: -1.1455 },
  { slug: "gare-de-bayonne", name: "Gare de Bayonne", kind: "gare", citySlug: "bayonne", cityName: "Bayonne", lat: 43.4968, lon: -1.4703 },
  { slug: "gare-de-biarritz", name: "Gare de Biarritz", kind: "gare", citySlug: "biarritz", cityName: "Biarritz", lat: 43.4593, lon: -1.5459 },
  { slug: "gare-d-angouleme", name: "Gare d'Angoulême", kind: "gare", citySlug: "angouleme", cityName: "Angoulême", lat: 45.6535, lon: 0.1646 },
  { slug: "gare-de-poitiers", name: "Gare de Poitiers", kind: "gare", citySlug: "poitiers", cityName: "Poitiers", lat: 46.5822, lon: 0.3332 },
  { slug: "gare-de-limoges-benedictins", name: "Gare de Limoges-Bénédictins", kind: "gare", citySlug: "limoges", cityName: "Limoges", lat: 45.8360, lon: 1.2674 },
  { slug: "gare-de-toulouse-matabiau", name: "Gare de Toulouse-Matabiau", kind: "gare", citySlug: "toulouse", cityName: "Toulouse", lat: 43.6112, lon: 1.4536 },
  { slug: "gare-de-montpellier-saint-roch", name: "Gare de Montpellier-Saint-Roch", kind: "gare", citySlug: "montpellier", cityName: "Montpellier", lat: 43.6047, lon: 3.8807 },
  { slug: "gare-de-nimes", name: "Gare de Nîmes", kind: "gare", citySlug: "nimes", cityName: "Nîmes", lat: 43.8366, lon: 4.3600 },
  { slug: "gare-de-perpignan", name: "Gare de Perpignan", kind: "gare", citySlug: "perpignan", cityName: "Perpignan", lat: 42.6962, lon: 2.8798 },
  { slug: "gare-de-carcassonne", name: "Gare de Carcassonne", kind: "gare", citySlug: "carcassonne", cityName: "Carcassonne", lat: 43.2180, lon: 2.3518 },
  { slug: "gare-de-lourdes", name: "Gare de Lourdes", kind: "gare", citySlug: "lourdes", cityName: "Lourdes", lat: 43.1003, lon: -0.0421 },
  { slug: "gare-d-aix-en-provence-tgv", name: "Gare d'Aix-en-Provence TGV", kind: "gare", citySlug: "aix-en-provence", cityName: "Aix-en-Provence", lat: 43.4552, lon: 5.3175 },
  { slug: "gare-d-avignon-tgv", name: "Gare d'Avignon TGV", kind: "gare", citySlug: "avignon", cityName: "Avignon", lat: 43.9215, lon: 4.7861 },
  { slug: "gare-de-nice-ville", name: "Gare de Nice-Ville", kind: "gare", citySlug: "nice", cityName: "Nice", lat: 43.7045, lon: 7.2619 },
  { slug: "gare-de-cannes", name: "Gare de Cannes", kind: "gare", citySlug: "cannes", cityName: "Cannes", lat: 43.5538, lon: 7.0197 },
  { slug: "gare-de-toulon", name: "Gare de Toulon", kind: "gare", citySlug: "toulon", cityName: "Toulon", lat: 43.1283, lon: 5.9293 },
  { slug: "gare-de-bastia", name: "Gare de Bastia", kind: "gare", citySlug: "bastia", cityName: "Bastia", lat: 42.7020, lon: 9.4477 },
];

const BY_SLUG = new Map(TRANSPORT_HUBS.map((h) => [h.slug, h]));

export function hubBySlug(slug: string | undefined | null): Hub | null {
  if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null;
  return BY_SLUG.get(slug) ?? null;
}

export const hubsOfCity = (citySlug: string): Hub[] => TRANSPORT_HUBS.filter((h) => h.citySlug === citySlug);

/** Lieu prêt pour le champ d'adresse du formulaire. */
export const hubPlace = (h: Hub) => ({ label: h.name, lat: h.lat, lon: h.lon, kind: "poi" as const });

/**
 * Destinations courantes au départ d'une ville : pour montrer de vrais prix sur la page de la ville, sans page par trajet
 * (« VTC Nantes Angers » n'a pas de volume de recherche mesurable, Ubersuggest, 26/12/2026).
 * Centre de la commune ou entrée du site, contrôlés avec GeoNames, Wikipédia et OpenChargeMap.
 */
export type Destination = { slug: string; name: string; label: string; citySlug: string; lat: number; lon: number };
export const DESTINATIONS: readonly Destination[] = [
  { slug: "clisson", name: "Clisson", label: "Clisson, centre", citySlug: "nantes", lat: 47.0871, lon: -1.283 },
  { slug: "pornic", name: "Pornic", label: "Pornic, centre", citySlug: "nantes", lat: 47.1158, lon: -2.1033 },
  { slug: "saint-nazaire", name: "Saint-Nazaire", label: "Saint-Nazaire, centre", citySlug: "nantes", lat: 47.2751, lon: -2.2179 },
  { slug: "la-baule", name: "La Baule", label: "La Baule, centre", citySlug: "nantes", lat: 47.2867, lon: -2.3908 },
  { slug: "la-roche-sur-yon", name: "La Roche-sur-Yon", label: "La Roche-sur-Yon, centre", citySlug: "nantes", lat: 46.6697, lon: -1.4276 },
  { slug: "puy-du-fou", name: "Puy du Fou", label: "Puy du Fou, Les Epesses", citySlug: "nantes", lat: 46.8934, lon: -0.9313 },
  { slug: "angers", name: "Angers", label: "Angers, centre", citySlug: "nantes", lat: 47.4716, lon: -0.552 },
  { slug: "rennes", name: "Rennes", label: "Rennes, centre", citySlug: "nantes", lat: 48.1111, lon: -1.6743 },
  { slug: "les-sables-d-olonne", name: "Les Sables-d'Olonne", label: "Les Sables-d'Olonne, centre", citySlug: "nantes", lat: 46.4967, lon: -1.7831 },
  { slug: "saint-martin-de-re", name: "Saint-Martin-de-Ré", label: "Saint-Martin-de-Ré, centre", citySlug: "la-rochelle", lat: 46.2027, lon: -1.3672 },
];
/**
 * Autres lieux des pages de trajets : gares et arrivées sans page à elles. Gares : Trainline Stations (ODbL). Communes : GeoNames (CC BY 4.0).
 * Stations, parkings et sites : entrée ou centre, à quelques centaines de mètres près.
 */
const PLACES: readonly { slug: string; label: string; lat: number; lon: number }[] = [
  { slug: "paris-centre", label: "Paris, centre", lat: 48.8534, lon: 2.3488 },
  { slug: "courchevel-1850", label: "Courchevel 1850", lat: 45.4154, lon: 6.6364 },
  { slug: "val-thorens", label: "Val Thorens, Les Belleville", lat: 45.298, lon: 6.58 },
  { slug: "gare-de-bourg-saint-maurice", label: "Gare de Bourg-Saint-Maurice", lat: 45.619, lon: 6.771 },
  { slug: "val-d-isere", label: "Val-d'Isère, centre", lat: 45.4485, lon: 6.9797 },
  { slug: "gare-de-saint-raphael", label: "Gare de Saint-Raphaël-Valescure", lat: 43.424, lon: 6.769 },
  { slug: "saint-tropez", label: "Saint-Tropez, centre", lat: 43.2676, lon: 6.6405 },
  { slug: "aix-en-provence-centre", label: "Aix-en-Provence, gare du centre", lat: 43.523, lon: 5.445 },
  { slug: "avignon-centre", label: "Avignon, gare du centre", lat: 43.942, lon: 4.805 },
  { slug: "gare-lorraine-tgv", label: "Gare Lorraine TGV, Louvigny", lat: 48.948, lon: 6.17 },
  { slug: "reims-centre", label: "Reims, gare du centre", lat: 49.25, lon: 4.033 },
  { slug: "gare-meuse-tgv", label: "Gare Meuse TGV, Les Trois-Domaines", lat: 48.979, lon: 5.271 },
  { slug: "verdun", label: "Verdun, centre", lat: 49.1596, lon: 5.3829 },
  { slug: "mont-saint-michel-parking", label: "Mont-Saint-Michel, parkings et navettes", lat: 48.6085, lon: -1.5075 },
  { slug: "gare-d-auray", label: "Gare d'Auray", lat: 47.68, lon: -3.0 },
  { slug: "quiberon-gare-maritime", label: "Quiberon, gare maritime de Port-Maria", lat: 47.4766, lon: -3.1245 },
  { slug: "gare-de-vernon-giverny", label: "Gare de Vernon-Giverny", lat: 49.091, lon: 1.479 },
  { slug: "giverny", label: "Giverny, maison de Claude Monet", lat: 49.0755, lon: 1.5337 },
  { slug: "porto-vecchio", label: "Porto-Vecchio, centre", lat: 41.591, lon: 9.2795 },
];
export const destinationsOf = (citySlug: string): Destination[] => DESTINATIONS.filter((d) => d.citySlug === citySlug);
/** Gare, aéroport ou destination, prêt pour le champ d'adresse. */
export function bookingPlace(slug: string | undefined | null) {
  const hub = hubBySlug(slug);
  if (hub) return hubPlace(hub);
  const d = DESTINATIONS.find((x) => x.slug === slug) ?? PLACES.find((x) => x.slug === slug);
  return d ? { label: d.label, lat: d.lat, lon: d.lon, kind: "poi" as const } : null;
}
