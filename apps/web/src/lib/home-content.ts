/** Textes de l'accueil client. Uniquement ce que l'appli fait vraiment ; les chiffres viennent des règles communes. */
import { formatEuros, WAITING_SLICE_CENTS, WAITING_SLICE_MIN, waitingFreeMin } from "@relais/shared";
import type { IconName } from "@/components/icons";
import { ORDER_ANSWER, type Fact, type Faq } from "@/lib/local-content";
import { PUBLISHER } from "@/lib/legal";

/** Quand le service est ouvert partout : la question que tout le monde pose. */
export const homeFaq = (orders: boolean): Faq[] => orders ? [{ question: "Peut-on réserver là où aucun chauffeur n’est affiché ?", answer: ORDER_ANSWER }, ...HOME_FAQ] : HOME_FAQ;

/** La définition du service, en deux phrases qui se lisent seules. */
export const HOME_ANSWER = `Relais VTC est un site français de réservation de chauffeurs privés, des VTC indépendants, édité par ${PUBLISHER.name}. Vous choisissez votre chauffeur et vous voyez le prix de votre trajet. S'il est libre, la course est confirmée aussitôt.`;

export type RideStep = { title: string; text: string; icon: IconName };
export const HOME_STEPS: RideStep[] = [
  { title: "Vous indiquez votre trajet", text: "Départ, arrivée, date et heure. Le prix s’affiche avant l’envoi, avec le coût de vos options.", icon: "pin" },
  { title: "Votre course est confirmée", text: "Si le chauffeur choisi est libre, la confirmation est immédiate. Sinon, il vous répond. Vous pouvez aussi en choisir un autre.", icon: "check" },
  { title: "Vous suivez son arrivée", text: "Vous recevez un lien personnel. Vous y voyez quand le chauffeur part et quand il est sur place, et vous pouvez y signaler un vol ou un train en retard.", icon: "rides" },
  { title: "Vous êtes arrivé", text: "Vous réglez directement le chauffeur, qui vous remet la facture.", icon: "route" },
];

export const HOME_RULES: Fact[] = [
  { term: "Le prix", text: "Calculé avec les tarifs du chauffeur, majorations comprises. Une fois la course confirmée, il ne change plus, sauf si vous la modifiez ou si l’attente est facturée." },
  { term: "L’attente", text: `${waitingFreeMin("")} minutes gratuites, ${waitingFreeMin("Aéroport")} à l’aéroport. Ensuite, ${formatEuros(WAITING_SLICE_CENTS)} par tranche de ${WAITING_SLICE_MIN} minutes entamée, que le chauffeur peut choisir d’offrir.` },
  { term: "L’annulation", text: "Gratuite et en ligne jusqu’à 2 heures avant la prise en charge." },
];

/** Les mêmes règles, résumées par un chiffre. */
export const HOME_FIGURES: { figure: string; unit?: string; term: string; text: string }[] = [
  { figure: "1", unit: "prix", term: "Le prix", text: "Affiché avant l’envoi, majorations comprises. Une fois la course confirmée, il ne change plus, sauf si vous la modifiez ou si l’attente est facturée." },
  { figure: String(waitingFreeMin("")), unit: "min", term: "L’attente", text: `Gratuites, et ${waitingFreeMin("Aéroport")} minutes à l’aéroport. Ensuite, ${formatEuros(WAITING_SLICE_CENTS)} par tranche de ${WAITING_SLICE_MIN} minutes entamée, que le chauffeur peut choisir d’offrir.` },
  { figure: "2", unit: "h", term: "L’annulation", text: "Vous annulez gratuitement, en ligne, jusqu’à 2 heures avant la prise en charge." },
];

export const HOME_FAQ: Faq[] = [
  { question: "Faut-il créer un compte pour réserver ?", answer: "Non. Vous envoyez votre demande avec votre nom et votre téléphone, et vous la suivez avec un lien personnel. Un compte sert seulement à retrouver vos trajets et votre chauffeur habituel." },
  { question: "Qui sont les chauffeurs de Relais VTC ?", answer: "Des chauffeurs VTC indépendants. Relais VTC vérifie leur fiche avant de les rendre réservables. Chacun fixe ses propres tarifs et choisit les heures où il se rend réservable." },
  { question: "Comment se règle la course ?", answer: "Directement auprès du chauffeur. Aucun paiement en ligne n’est demandé pour le moment." },
  { question: "Relais VTC, est-ce un taxi ou un Uber ?", answer: "Ni l’un ni l’autre. Un taxi se prend dans la rue ou à une station, et son compteur donne le prix. Uber attribue une voiture à la demande. Relais VTC sert à réserver à l’avance un chauffeur privé indépendant, au prix affiché. Le site n’a aucun lien avec Uber." },
  { question: "Peut-on réserver un VTC pour partir tout de suite ?", answer: "Non. Un VTC se réserve toujours à l’avance, au moins une heure avant le départ sur Relais VTC. Un taxi, lui, peut être pris dans la rue ou à une station." },
  { question: "Où trouver un chauffeur avec Relais VTC ?", answer: "Chaque région a sa page, avec ses aéroports, ses gares et ses événements. Elle indique le nombre de chauffeurs réservables aujourd’hui, même quand il n’y en a pas encore." },
];
