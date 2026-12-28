/**
 * Trajets : une liste choisie (Grand Ouest ici, reste de la France dans trips-france.ts), chacun avec une vraie difficulté à expliquer (correspondance, péage, mauvaise gare). Jamais une page par couple de villes.
 * Le volume de recherche de ces trajets est faible (10 à 70 par mois, OpenSEO, 28/12/2026) : ils servent la réservation, pas la quantité.
 * Prix : seulement ceux des chauffeurs vérifiés de la ville de départ. Durée : IGN, hors circulation.
 */
import { bookingPlace, cityBySlug, REGIONS, type Region } from "@relais/shared";
import { FRANCE_TRIPS } from "./trips-france";
import type { Source } from "./city-guides";
import type { Fact, Faq } from "./local-content";

export type Trip = {
  slug: string; from: string; to: string;
  /** Ville dont les chauffeurs font le départ. */ city: string;
  title: string; name: string; lead: string; facts: Fact[]; faq: Faq[]; sources: Source[]; checked: string;
};
export const TRIPS_PATH = "/trajets";
export const tripPath = (slug: string) => `${TRIPS_PATH}/${slug}`;

const NAVETTE: Source = { label: "Aéroport Nantes Atlantique, navette", url: "https://www.nantes.aeroport.fr/en/acces-and-transports/airport-shuttle" };
const PARKING: Source = { label: "Aéroport Nantes Atlantique, tarifs 2026 du dépose-minute (PDF)", url: "https://www.nantes.aeroport.fr/sites/default/files/2026-01/Brochure%20tarifs%20parkings%202026.pdf" };
const checked = "2026-12-28";

const GRAND_OUEST: readonly Trip[] = [
  {
    slug: "aeroport-nantes-atlantique-la-baule", from: "aeroport-nantes-atlantique", to: "gare-de-la-baule-escoublac", city: "nantes", checked,
    name: "Aéroport de Nantes, La Baule", title: "De l'aéroport de Nantes à La Baule",
    lead: "Un trajet direct, sans passer par la gare de Nantes. Vous donnez l'heure du vol, le chauffeur attend 60 minutes gratuitement.",
    facts: [
      { term: "Prise en charge", text: "À l'aérogare, au point convenu avec le chauffeur. Son numéro est sur votre page de suivi." },
      { term: "Arrivée", text: "À votre adresse. L'exemple de cette page s'arrête à la gare de La Baule-Escoublac, place Rhin-et-Danube : remplacez-la par votre hôtel ou votre location." },
      { term: "L'autre solution", text: "La navette de l'aéroport jusqu'à la gare de Nantes, puis un train. Moins cher quand on voyage seul et léger, plus long avec une correspondance." },
    ],
    faq: [
      { question: "Que se passe-t-il si l'avion arrive après le dernier train ?", answer: "Un VTC réservé vous attend quand même : annoncez la nouvelle heure depuis votre page de suivi. Les tarifs de nuit de certains chauffeurs sont plus élevés, et déjà compris dans le prix affiché." },
      { question: "Peut-on s'arrêter en route, à Guérande ou à Pornichet ?", answer: "Oui, mais le prix affiché couvre le trajet direct. Écrivez l'arrêt dans votre message : le chauffeur vous dit avant la course si cela change le prix." },
    ],
    sources: [NAVETTE, { label: "TER Pays de la Loire, gare de La Baule-Escoublac", url: "https://www.ter.sncf.com/pays-de-la-loire/se-deplacer/gares/la-baule-escoublac-87481754" }],
  },
  {
    slug: "aeroport-nantes-atlantique-saint-nazaire", from: "aeroport-nantes-atlantique", to: "gare-de-saint-nazaire", city: "nantes", checked,
    name: "Aéroport de Nantes, Saint-Nazaire", title: "De l'aéroport de Nantes à Saint-Nazaire",
    lead: "Pour un rendez-vous aux chantiers, un embarquement ou un week-end : de l'aérogare à la bonne entrée, sans correspondance.",
    facts: [
      { term: "Prise en charge", text: "À l'aérogare. Indiquez l'heure d'arrivée du vol et son numéro dans votre demande." },
      { term: "Arrivée", text: "La gare est place Pierre-Sémard. Pour un site industriel, donnez l'adresse de l'entrée des visiteurs et le nom de votre contact." },
      { term: "À plusieurs", text: "Une équipe avec du matériel dépasse vite une berline. Indiquez le nombre de personnes et de bagages : seuls les véhicules assez grands s'affichent." },
    ],
    faq: [
      { question: "Le chauffeur peut-il attendre la fin de la réunion ?", answer: "Demandez-le dans votre message. Selon la durée, il est souvent plus simple de réserver deux courses, l'aller et le retour." },
      { question: "Existe-t-il un train depuis l'aéroport ?", answer: "Non, l'aéroport n'a pas de gare. La navette rejoint la gare de Nantes, accès Sud, et les trains pour Saint-Nazaire partent de là." },
    ],
    sources: [NAVETTE, { label: "SNCF Gares & Connexions, Saint-Nazaire", url: "https://www.garesetconnexions.sncf/fr/gares-services/saint-nazaire" }],
  },
  {
    slug: "gare-de-nantes-aeroport-nantes-atlantique", from: "gare-de-nantes", to: "aeroport-nantes-atlantique", city: "nantes", checked,
    name: "Gare de Nantes, aéroport", title: "De la gare de Nantes à l'aéroport",
    lead: "La gare de Nantes a deux accès, Nord et Sud, de chaque côté des voies. Précisez le vôtre pour partir à l'heure.",
    facts: [
      { term: "Prise en charge", text: "Accès Nord, 27 boulevard de Stalingrad, ou accès Sud, rue de Lourmel. Écrivez votre choix dans la demande." },
      { term: "Dépose à l'aéroport", text: "Au dépose-minute, à environ deux minutes à pied de l'aérogare. L'aéroport y conseille un arrêt de moins de dix minutes." },
      { term: "L'autre solution", text: "La navette de l'aéroport part tous les jours de la gare, accès Sud. Elle suit des horaires fixes ; un VTC part à l'heure que vous choisissez." },
    ],
    faq: [
      { question: "Combien de temps avant le vol faut-il partir ?", answer: "Partez de l'heure limite donnée par votre compagnie, ajoutez la durée de route de cette page, puis une marge pour la circulation du matin et du soir. La durée affichée ne tient pas compte des bouchons." },
      { question: "Mon train a du retard, vais-je perdre ma course ?", answer: "Non. Annoncez la nouvelle heure depuis votre page de suivi : le chauffeur est prévenu, l'attente gratuite de 15 minutes repart de cette heure et le prix ne change pas." },
    ],
    sources: [{ label: "SNCF Gares & Connexions, Nantes", url: "https://www.garesetconnexions.sncf/fr/gares-services/nantes" }, NAVETTE, PARKING],
  },
  {
    slug: "gare-de-nantes-puy-du-fou", from: "gare-de-nantes", to: "puy-du-fou", city: "nantes", checked,
    name: "Gare de Nantes, Puy du Fou", title: "De la gare de Nantes au Puy du Fou",
    lead: "Le parc est aux Epesses, en Vendée, loin des grandes gares. Réservez l'aller et le retour en même temps, surtout un soir de spectacle.",
    facts: [
      { term: "Avant d'acheter le train", text: "Comparez avec la gare de Cholet, plus proche du parc. Si votre train y passe, demandez plutôt une prise en charge là-bas." },
      { term: "Le retour", text: "Les nocturnes finissent tard. Une course de nuit se réserve à l'avance : ne comptez pas trouver une voiture sur place." },
      { term: "En famille", text: "Indiquez l'âge des enfants et demandez un siège adapté. L'option s'affiche seulement si le chauffeur la propose." },
    ],
    faq: [
      { question: "Le chauffeur peut-il attendre pendant la visite ?", answer: "Rarement une journée entière. Le plus simple est de réserver une course à l'aller et une autre au retour, avec l'heure de sortie prévue." },
      { question: "Où se fait la dépose au Puy du Fou ?", answer: "À l'entrée indiquée sur votre billet ou votre réservation d'hôtel. Donnez son nom au chauffeur : le parc et ses hôtels n'ont pas tous la même entrée." },
    ],
    sources: [{ label: "SNCF Gares & Connexions, Nantes", url: "https://www.garesetconnexions.sncf/fr/gares-services/nantes" }],
  },
  {
    slug: "gare-de-la-rochelle-ile-de-re", from: "gare-de-la-rochelle", to: "saint-martin-de-re", city: "la-rochelle", checked,
    name: "Gare de La Rochelle, île de Ré", title: "De la gare de La Rochelle à l'île de Ré",
    lead: "Aucun train ne va sur l'île. Le trajet passe par un pont à péage, dont le tarif change trois fois dans l'année.",
    facts: [
      { term: "Prise en charge", text: "Place Pierre-Sémard, devant la gare, ou côté parkings, avenue Jean-Moulin. Convenez du côté avec le chauffeur." },
      { term: "Le péage", text: "Saison haute du 15 juin au 15 septembre, saison basse du 15 novembre au 1er mars, saison moyenne entre les deux, selon le règlement 2025 du Département. Demandez s'il est compris." },
      { term: "Arrivée", text: "L'exemple s'arrête à Saint-Martin-de-Ré. L'île est longue : Ars-en-Ré ou Saint-Clément sont nettement plus loin, avec un autre prix." },
    ],
    faq: [
      { question: "Le péage du pont s'ajoute-t-il au prix ?", answer: "Seulement si le chauffeur vous l'a annoncé avant de confirmer. Posez la question dans votre message, et gardez sa réponse." },
      { question: "Combien de temps faut-il en été ?", answer: "Plus que la durée affichée, qui ne compte pas les bouchons. Le pont est la seule route : en été, prévoyez une marge, surtout pour un train au retour." },
    ],
    sources: [{ label: "Pont de Ré, règlement et saisons 2025 (PDF)", url: "https://pont-iledere.fr/wp-content/uploads/2024/12/Reglement-2025-passage-du-pont-de-Re.pdf" }, { label: "OUIGO, gare de La Rochelle", url: "https://www.ouigo.com/gares/la-rochelle" }],
  },
];
/** Demande de Mehdi (28/12/2026) : ces pages s'ouvrent aux moteurs sans attendre un chauffeur. Sans chauffeur, elles le disent et n'affichent ni prix ni réservation. */
export const TRIPS: readonly Trip[] = [...GRAND_OUEST, ...FRANCE_TRIPS];
export const tripBySlug = (slug: string): Trip | null => TRIPS.find((t) => t.slug === slug) ?? null;
export const tripsOf = (city: string): Trip[] => TRIPS.filter((t) => t.city === city || t.to.includes(city));
export const tripPlaces = (t: Trip) => ({ from: bookingPlace(t.from)!, to: bookingPlace(t.to)! });

export const tripDepartment = (t: Trip): string => cityBySlug(t.city)!.department;
/** Trajets qui partent d'un de ces départements. */
export const tripsFrom = (departments: readonly string[]): Trip[] => TRIPS.filter((t) => departments.includes(tripDepartment(t)));
/** Pour la page qui les réunit : par région de départ, dans l'ordre des trajets. */
export const tripsByRegion = (): { region: Region; trips: Trip[] }[] => {
  const groups = new Map<Region, Trip[]>();
  for (const t of TRIPS) { const r = REGIONS.find((x) => x.departments.includes(tripDepartment(t)))!; groups.set(r, [...(groups.get(r) ?? []), t]); }
  return [...groups].map(([region, trips]) => ({ region, trips }));
};
