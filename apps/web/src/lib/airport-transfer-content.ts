import { AIRPORT_TRANSFERS, HOTEL_TRANSFERS, NANTES_HOTEL_TRANSFERS, type TransferMode } from "./airport-transfers";
import type { Faq } from "./local-content";
import type { Source } from "./city-guides";

type TransferContent = { path: string; title: string; description: string; label: string; h1: string; lead: string; sections: { title: string; text: string; points: string[] }[]; faq: Faq[]; sources: Source[] };
const rules: Source = { label: "DGCCRF, taxis et VTC : règles de réservation", url: "https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/taxis-vtc-motos-pro-ce-quil-faut-savoir" };
const shuttle: Source = { label: "Nantes Atlantique, navette et transports en commun", url: "https://www.nantes.aeroport.fr/fr/acces-et-transports/navette-aeroport" };
const hotels: Source = { label: "Nantes Atlantique, hôtels à proximité", url: "https://www.nantes.aeroport.fr/fr/hotels-proximite" };
const taxis: Source = { label: "Nantes Atlantique, accès et taxis", url: "https://www.nantes.aeroport.fr/fr/acces-et-transports/taxis" };
export const TRANSFER_CONTENT: Record<TransferMode, TransferContent> = {
  airports: {
    path: AIRPORT_TRANSFERS, title: "Transfert aéroport en France : VTC sur réservation", label: "Transferts aéroport",
    description: "Comparez un transfert aéroport avec chauffeur privé en France : Nantes, Paris, Lyon et autres aéroports. Prix avant demande et disponibilité réelle.",
    h1: "Votre transfert aéroport, sans détour.",
    lead: "De votre vol à votre destination, ou de votre adresse au terminal. Choisissez un aéroport, renseignez le trajet et vérifiez les chauffeurs disponibles.",
    sections: [
      { title: "Aller vers l'aéroport ou en repartir", text: "Les deux trajets se préparent différemment. Au départ d'une adresse, prévoyez l'heure à laquelle vous devez être au terminal, pas l'heure du décollage. À l'arrivée, donnez l'heure de votre vol pour organiser la rencontre.", points: ["Indiquez le code aéroport et le terminal lorsqu'il existe.", "Prévoyez le nombre de passagers et les bagages, y compris les équipements hors format.", "Après confirmation, conservez votre lien de suivi et les coordonnées du chauffeur."] },
      { title: "Comparer un VTC, un taxi et les transports en commun", text: "Le prix d'un VTC est libre et le véhicule se réserve à l'avance. Un taxi peut être pris dans sa station et suit les règles tarifaires applicables. Une navette ou un train peut être adapté si ses horaires et le dernier trajet correspondent à votre voyage.", points: ["Comparez le coût pour tout le groupe, pas seulement le prix d'un billet.", "Vérifiez les éventuels frais de péage, d'attente et d'options avant la confirmation.", "Si le dernier chauffeur ne correspond pas à votre besoin, consultez les autres options de transport."] },
    ],
    faq: [
      { question: "Taxi aéroport ou VTC : comment choisir ?", answer: "Pour partir immédiatement, consultez la station de taxis. Pour préparer un transfert à une heure et une adresse définies, comparez une voiture réservée. Relais VTC ne réserve pas de taxis." },
      { question: "Comment réserver un transfert aéroport en VTC ?", answer: "Choisissez votre aéroport, saisissez l'autre adresse et la date, vérifiez la capacité du véhicule puis le prix. Envoyez votre demande et attendez la confirmation avant de considérer le trajet comme réservé." },
      { question: "Peut-on commander un transfert de nuit ?", answer: "Un trajet de nuit peut être demandé en avance. La disponibilité dépend de la zone et du chauffeur ; les majorations éventuelles sont à vérifier dans le prix du trajet." },
      { question: "Puis-je rejoindre une autre ville depuis l'aéroport ?", answer: "Oui, si un chauffeur peut assurer le trajet demandé. Inscrivez la destination exacte, même hors de la métropole, et vérifiez le prix et la confirmation de la course." },
      { question: "Que faire si mon vol est retardé ?", answer: "Indiquez la nouvelle heure d'arrivée depuis le suivi de votre réservation et prenez contact avec le chauffeur attribué si nécessaire. Vérifiez le point de rencontre et les conditions d'attente." },
    ], sources: [rules],
  },
  hotels: {
    path: HOTEL_TRANSFERS, title: "Transfert aéroport hôtel : réserver un chauffeur privé", label: "Aéroport ↔ hôtel",
    description: "Réservez un transfert privé de l'aéroport à votre hôtel et le retour. Préparez adresse, vol, bagages, enfants et heure de prise en charge.",
    h1: "De l’aéroport à votre hôtel.",
    lead: "Votre chambre est réservée ? Il reste la dernière étape. Préparez une voiture avec chauffeur jusqu’à l’adresse de votre hôtel, ou le retour vers l’aéroport.",
    sections: [
      { title: "Voyager directement jusqu'à son hébergement", text: "Un établissement peut avoir plusieurs bâtiments, une réception à l'écart de la route ou une entrée différente selon l'heure. Copiez le nom et l'adresse complète de votre confirmation d'hôtel, puis sélectionnez l'adresse proposée dans le formulaire.", points: ["Hôtel ou appart'hôtel : donnez le numéro, la rue et la commune.", "Résidence ou location : signalez le point où le véhicule peut accéder à l'allée, sans communiquer de code d'entrée public.", "Avec enfants ou valises volumineuses : vérifiez les options et la capacité du véhicule."] },
      { title: "Réserver le retour à l'aéroport", text: "Le trajet retour dépend de votre vol de départ, des heures d'enregistrement et de la circulation. Indiquez l'heure à laquelle vous souhaitez être pris en charge à l'hôtel et le terminal de départ.", points: ["Pour un vol matinal, convenez du lieu de rendez-vous avec la réception.", "Pour un aller-retour, préparez chaque course avec ses propres date et heure.", "Comparez aussi la navette éventuellement proposée par l'hôtel."] },
    ],
    faq: [
      { question: "Un chauffeur peut-il me déposer devant mon hôtel ?", answer: "Le trajet est préparé vers l'adresse de l'établissement. Si les rues sont piétonnes, fermées ou à accès limité, convenez avec le chauffeur du point de dépose le plus adapté." },
      { question: "Faut-il avoir réservé son hôtel sur Relais VTC ?", answer: "Non. Relais VTC est un service indépendant de transport avec chauffeur, pas un site de réservation d'hébergement. Vous saisissez l'adresse de votre hébergement, quelle que soit la façon dont vous avez réservé." },
      { question: "Peut-on réserver un van pour une famille et des valises ?", answer: "Vérifiez les places, la capacité de chargement et les options disponibles pour le trajet avant de confirmer. Indiquez les bagages volumineux et l'âge des enfants si un siège adapté est nécessaire." },
    ], sources: [rules],
  },
  nantes: {
    path: NANTES_HOTEL_TRANSFERS, title: "Transfert aéroport Nantes Atlantique – hôtel : VTC", label: "Nantes Atlantique ↔ hôtel",
    description: "Transfert Nantes Atlantique vers un hôtel à Nantes, Bouguenais, Rezé ou Saint-Herblain. Comparez les chauffeurs et vérifiez le prix avant réservation.",
    h1: "Aéroport de Nantes, direction votre hôtel.",
    lead: "Nantes Atlantique (NTE) est au sud-ouest de la métropole. Préparez votre trajet vers le centre, la gare, la Cité des Congrès ou un hôtel de la périphérie.",
    sections: [
      { title: "Où se trouve votre hôtel ?", text: "Pour un hôtel près de l'aéroport, vérifiez d'abord le service de navette de l'établissement. Pour la Cité des Congrès ou les hôtels de la gare, le trajet routier diffère d'une arrivée dans l'hypercentre ou à Saint-Herblain.", points: ["Bouguenais et Rezé : précisez l'établissement et sa rue, pas seulement « hôtel aéroport ».", "Gare Sud, Euronantes et Cité des Congrès : donnez la réception ou le lieu de dépose convenu.", "Centre-ville et Île de Nantes : vérifiez l'accès voiture à votre hébergement.", "Pour un hôtel sur la côte, à Saint-Nazaire ou La Baule, précisez la destination exacte et les bagages."] },
      { title: "À l'arrivée à Nantes Atlantique", text: "L'aéroport indique des points dédiés aux taxis : ils ne constituent pas automatiquement le rendez-vous d'un VTC. Une fois votre course confirmée, convenez du point exact depuis votre suivi. Si vous cherchez une alternative, la navette dessert notamment la gare Sud et le secteur Hôtel Dieu.", points: ["Indiquez votre numéro de vol pour que le chauffeur puisse identifier votre arrivée.", "Vérifiez l'heure de réception de votre hôtel, surtout le soir.", "Pour le vol retour, choisissez votre heure de prise en charge en tenant compte de la circulation."] },
    ],
    faq: [
      { question: "Comment rejoindre un hôtel nantais depuis l'aéroport Nantes Atlantique ?", answer: "La navette aéroport rejoint la gare Sud, le secteur de la Cité des Congrès et Hôtel Dieu. Un transfert VTC réservé se prépare de l'aérogare à l'adresse de votre hôtel, en fonction des chauffeurs disponibles." },
      { question: "Est-ce utile de réserver pour un hôtel près des pistes ?", answer: "Vérifiez si votre établissement propose une navette et ses horaires. Une voiture réservée peut être utile si la navette ne correspond pas à l'heure de votre vol ou au nombre de voyageurs et bagages." },
      { question: "Combien coûte un transfert entre Nantes Atlantique et un hôtel ?", answer: "Le prix dépend de l'adresse, de la date, de la distance et du véhicule. Le comparateur affiche les offres réelles pour le trajet saisi avant l'envoi d'une demande. Il n'existe pas un prix unique pour tous les hôtels." },
    ], sources: [shuttle, hotels, taxis, rules],
  },
};
