/**
 * Contenu propre à une ville ou un lieu, pour les pages publiques de l'annuaire.
 * Règle : uniquement des faits vérifiés (source en commentaire) ou des règles réelles de l'appli. Ni avis, ni prix, ni délai inventés.
 * Une page n'est publiée que si un chauffeur vérifié y est réservable (lib/directory).
 */
import { formatEuros, NO_SHOW_BP, noShowWaitMin, type Hub, WAITING_SLICE_CENTS, WAITING_SLICE_MIN, waitingFreeMin, waitLabel } from "@relais/shared";
import { CITY_GUIDES } from "./city-guides";
import { CITY_PROFILES } from "./city-profiles";
import { atPlace } from "./seo-paths";

/**
 * Pages locales validées par Mehdi : seules celles-ci peuvent être proposées à Google. Les autres fonctionnent, sans être indexées.
 * Les pages des régions et des départements sont ouvertes à sa demande du 28/12/2026 ; à zéro chauffeur, elles l'annoncent clairement.
 * Ajouter une page ici = l'avoir lue, avec un contenu qui lui est propre.
 */
const APPROVED = new Set<string>([
  "/chauffeurs/nantes", "/chauffeurs/departement", "/chauffeurs/region",
  // Grand Ouest, 28/12/2026 : contenu propre et sourcé. Mehdi les valide en acceptant leur mise en production ; d'ici là, version de test seulement.
  "/guides", "/trajets", ...Object.keys(CITY_GUIDES).map((slug) => `/chauffeurs/${slug}`),
  // Grandes villes, demande du 28/12/2026 : une page propre à chacune, avec ou sans chauffeur. Sans chauffeur, elle l'annonce.
  ...Object.keys(CITY_PROFILES).map((slug) => `/chauffeurs/${slug}`),
]);
export const isApproved = (path: string): boolean => [...APPROVED].some((p) => path === p || path.startsWith(`${p}/`));

export type Faq = { question: string; answer: string };
export type Fact = { term: string; text: string };

/** Territoire sans chauffeur installé, quand Relais VTC confirme lui-même les courses (lib/orders). */
export const ORDER_ANSWER = "Oui, en s'y prenant à l'avance : le délai dépend des chauffeurs proches, et le site vous l'indique. Votre course est confirmée dès la réservation, au prix affiché. Relais VTC la propose aux chauffeurs les plus proches et vous attribue le vôtre : son nom, son téléphone et sa voiture s'affichent sur votre page de suivi.";

const waiting = (address: string) => {
  const free = waitingFreeMin(address);
  return `${free} minutes d'attente sont gratuites, puis ${formatEuros(WAITING_SLICE_CENTS)} par tranche de ${WAITING_SLICE_MIN} minutes entamée. Le chauffeur peut choisir de ne pas la facturer.`;
};
const absence = (address: string) => `Le chauffeur vous attend ${waitLabel(noShowWaitMin(address))} après l'heure prévue. Ensuite, si vous êtes absent, ${NO_SHOW_BP / 100} % du prix reste dû.`;

/** VTC : réservation préalable obligatoire, prix fixé par le transporteur. Source : economie.gouv.fr, fiche « Taxis, VTC, motos-pro » (DGCCRF). */
const COMMON: Faq[] = [
  { question: "Quelle différence entre un taxi et un VTC ?", answer: "Un VTC se réserve toujours à l'avance : il ne peut pas être pris dans la rue ni attendre à une station de taxis. Son prix est fixé librement et vous le connaissez avant de réserver." },
  { question: "Quand ma course est-elle confirmée ?", answer: "Aussitôt, si le chauffeur choisi est libre à cette heure. Sinon, il vous répond, et vous pouvez en choisir un autre s'il tarde. Quand Relais VTC attribue lui-même le chauffeur, la course est confirmée dès la réservation. Le formulaire vous dit dans quel cas vous êtes avant l'envoi. Vous suivez ensuite chaque étape avec un lien personnel." },
];

/** `example` : une phrase avec un vrai prix calculé, ou rien. */
export const cityFaq = (city: string, example = ""): Faq[] => [
  { question: `Vous cherchez un taxi ${atPlace(city)} ?`, answer: "Pour partir tout de suite, allez à une station ou appelez une compagnie locale : Relais VTC ne réserve pas de taxis. Pour un trajet prévu, un chauffeur VTC réservé à l'avance vient à l'adresse et à l'heure dites, à un prix connu avant le départ." },
  { question: `Comment réserver un VTC ${atPlace(city)} ?`, answer: "Choisissez un chauffeur, indiquez le départ, l'arrivée et l'heure, puis vérifiez le prix affiché. Vous envoyez votre demande sans créer de compte. La réservation se fait au moins une heure à l'avance." },
  { question: `Combien coûte un VTC ${atPlace(city)} ?`, answer: `${example ? `${example} ` : ""}Chaque chauffeur fixe ses tarifs. Le prix dépend de la distance, du temps de trajet et des options choisies, avec un minimum de course. Certains majorent la nuit, le dimanche et les jours fériés. Il s'affiche avant l'envoi de votre demande et ne change plus après la confirmation.` },
  { question: "Que se passe-t-il si je suis en retard ?", answer: `${waitingFreeMin("")} minutes d'attente sont gratuites à une adresse ou à la gare, ${waitingFreeMin("Aéroport")} à l'aéroport. Ensuite, ${formatEuros(WAITING_SLICE_CENTS)} par tranche de ${WAITING_SLICE_MIN} minutes entamée, que le chauffeur peut choisir de ne pas facturer.` },
  { question: "Et si je ne viens pas au rendez-vous ?", answer: `${absence("")} Cette attente est de ${waitLabel(noShowWaitMin("Gare"))} à la gare et de ${waitLabel(noShowWaitMin("Aéroport"))} à l'aéroport.` },
  { question: "Puis-je annuler ma réservation ?", answer: "Oui, gratuitement et en ligne, jusqu'à 2 heures avant la prise en charge, depuis votre page de suivi." },
  ...COMMON,
];

/** Réponses construites avec les vraies données du département : jamais une liste de villes sans chauffeur. */
export const hubFaq = (hub: Hub): Faq[] => {
  const airport = hub.kind === "aeroport";
  return [
    airport
      ? { question: "Que faire si mon vol a du retard ?", answer: "Annoncez la nouvelle heure d'arrivée depuis votre page de suivi : votre chauffeur est prévenu et l'attente repart de cette heure. Le prix de la course ne change pas." }
      : { question: "Que faire si mon train a du retard ?", answer: "Annoncez la nouvelle heure d'arrivée depuis votre page de suivi : votre chauffeur est prévenu et l'attente repart de cette heure. Le prix de la course ne change pas." },
    { question: "Combien de temps le chauffeur attend-il ?", answer: `${waiting(hub.name)} ${absence(hub.name)}` },
    { question: "Peut-on demander un siège enfant ou une pancarte d'accueil ?", answer: "Oui, si le chauffeur propose l'option. Elle apparaît dans son formulaire avec son prix, avant l'envoi de votre demande." },
    ...COMMON,
  ];
};

/**
 * Repères vérifiés le 25/12/2026.
 * Aéroport : code NTE, sur Bouguenais et Saint-Aignan-Grandlieu (Wikipédia) ; station devant le hall 1 et emplacement « Taxis commandés » devant les loueurs (nantes.aeroport.fr).
 * Gare : accès Nord 27 boulevard de Stalingrad, accès Sud rue de Lourmel (garesetconnexions.sncf) ; station de taxis en sous-sol côté Sud (metropole.nantes.fr).
 * Le point de rendez-vous des VTC n'est publié ni par l'aéroport ni par la gare : on le dit, on ne l'invente pas.
 */
const PLACES: Record<string, Fact[]> = {
  "aeroport-nantes-atlantique": [
    { term: "Où se trouve l'aéroport ?", text: "Au sud-ouest de Nantes, sur les communes de Bouguenais et de Saint-Aignan-Grandlieu. Son code est NTE." },
    { term: "Où retrouver votre chauffeur ?", text: "Convenez du point exact avec lui : son numéro figure sur votre page de suivi. La station devant le hall 1 et l'emplacement « Taxis commandés » sont réservés aux taxis, pas aux VTC." },
    { term: "Quelle heure indiquer ?", text: "L'heure d'arrivée de votre vol. Les 60 premières minutes d'attente sont gratuites, le temps de récupérer vos bagages." },
  ],
  "gare-de-nantes": [
    { term: "Accès Nord ou accès Sud ?", text: "La gare a deux entrées. L'accès Nord est au 27 boulevard de Stalingrad, face au Jardin des plantes. L'accès Sud est rue de Lourmel, près de la Cité des Congrès." },
    { term: "Où retrouver votre chauffeur ?", text: "Précisez l'accès choisi dans le message de votre demande, puis convenez du point exact avec lui. La cour des taxis, en sous-sol côté Sud, est réservée aux taxis." },
    { term: "Quelle heure indiquer ?", text: "L'heure d'arrivée de votre train, ou l'heure à laquelle vous voulez partir de chez vous. Les 15 premières minutes d'attente sont gratuites." },
  ],
};
export const placeFacts = (hubSlug: string): Fact[] => PLACES[hubSlug] ?? [];

/** Repères d'une ville, en bref : les pages du lieu donnent le détail. Mêmes sources que PLACES. */
const CITIES: Record<string, Fact[]> = {
  nantes: [
    { term: "Aéroport Nantes Atlantique", text: `Au sud-ouest de Nantes, sur Bouguenais et Saint-Aignan-Grandlieu. Indiquez l'heure d'arrivée de votre vol : ${waitingFreeMin("Aéroport")} minutes d'attente sont gratuites.` },
    { term: "Gare de Nantes", text: "Deux accès : au Nord, boulevard de Stalingrad ; au Sud, rue de Lourmel. Précisez le vôtre dans votre demande." },
    { term: "Taxi ou VTC", text: "Aux stations de l'aéroport et de la gare, ce sont des taxis. Un VTC se réserve avant, et vous convenez du point de rendez-vous avec le chauffeur." },
  ],
};
export const cityFacts = (citySlug: string): Fact[] => CITIES[citySlug] ?? [];

/** Les 24 communes de Nantes Métropole (metropole.nantes.fr). Un départ ailleurs reste possible : le chauffeur vous répond. */
const TOWNS: Record<string, string[]> = {
  nantes: ["Basse-Goulaine", "Bouaye", "Bouguenais", "Brains", "Carquefou", "Couëron", "Indre", "La Chapelle-sur-Erdre", "La Montagne", "Le Pellerin", "Les Sorinières", "Mauves-sur-Loire", "Nantes", "Orvault", "Rezé", "Saint-Aignan-Grandlieu", "Saint-Herblain", "Saint-Jean-de-Boiseau", "Saint-Léger-les-Vignes", "Saint-Sébastien-sur-Loire", "Sainte-Luce-sur-Loire", "Sautron", "Thouaré-sur-Loire", "Vertou"],
};
export const townsAround = (citySlug: string): string[] => TOWNS[citySlug] ?? [];
