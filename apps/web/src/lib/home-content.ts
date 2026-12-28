/** Textes de l'accueil client. Uniquement ce que l'appli fait vraiment ; les chiffres viennent des règles communes. */
import { formatEuros, WAITING_SLICE_CENTS, WAITING_SLICE_MIN, waitingFreeMin } from "@relais/shared";
import type { FilmStep } from "@/components/ride-film";
import { ORDER_ANSWER, type Fact, type Faq } from "@/lib/local-content";
import { PLANS } from "@/film/plans";
import { PUBLISHER } from "@/lib/legal";

/** Quand le service est ouvert partout : la question que tout le monde pose. */
export const homeFaq = (orders: boolean): Faq[] => orders ? [{ question: "Peut-on réserver là où aucun chauffeur n’est affiché ?", answer: ORDER_ANSWER }, ...HOME_FAQ] : HOME_FAQ;

/** La définition du service, en deux phrases qui se lisent seules. */
export const HOME_ANSWER = `Relais VTC est un site français de réservation de chauffeurs VTC indépendants, édité par ${PUBLISHER.name}. Vous choisissez votre chauffeur, vous voyez le prix de votre trajet, et la course est confirmée aussitôt s'il est libre.`;

export const HOME_FILM: FilmStep[] = [
  { title: "Vous indiquez votre trajet", text: "Départ, arrivée, date et heure. Le prix s’affiche avant toute demande, avec les options que vous avez choisies.", state: "Prix affiché", icon: "pin", ...PLANS.ville },
  { title: "Votre course est confirmée", text: "Si le chauffeur choisi est libre, la confirmation est immédiate. Sinon, il vous répond, ou vous en choisissez un autre.", state: "Course confirmée", icon: "check", ...PLANS.phares },
  { title: "Vous suivez son arrivée", text: "Un lien personnel montre chaque étape : en route, sur place, à bord. Un vol ou un train en retard s’annonce au même endroit.", state: "Chauffeur en route", icon: "rides", ...PLANS.route },
  { title: "Vous êtes arrivé", text: "Vous réglez directement le chauffeur, qui vous remet la facture.", state: "Course terminée", icon: "route", ...PLANS.arrivee },
];

export const HOME_RULES: Fact[] = [
  { term: "Le prix", text: "Calculé avec les tarifs du chauffeur, majorations comprises. Une fois la course confirmée, il ne change plus, sauf si vous la modifiez ou si l’attente est facturée." },
  { term: "L’attente", text: `${waitingFreeMin("")} minutes gratuites, ${waitingFreeMin("Aéroport")} à l’aéroport. Ensuite, ${formatEuros(WAITING_SLICE_CENTS)} par tranche de ${WAITING_SLICE_MIN} minutes entamée, que le chauffeur peut choisir d’offrir.` },
  { term: "L’annulation", text: "Gratuite et en ligne jusqu’à 2 heures avant la prise en charge." },
];

export const HOME_FAQ: Faq[] = [
  { question: "Faut-il créer un compte pour réserver ?", answer: "Non. Vous envoyez votre demande avec votre nom et votre téléphone, et vous la suivez avec un lien personnel. Un compte sert seulement à retrouver vos trajets et votre chauffeur habituel." },
  { question: "Qui sont les chauffeurs de Relais VTC ?", answer: "Des chauffeurs VTC indépendants. Relais VTC vérifie leur fiche avant de les rendre réservables. Chacun fixe ses propres tarifs et choisit les heures où il se rend réservable." },
  { question: "Comment se règle la course ?", answer: "Directement auprès du chauffeur. Aucun paiement en ligne n’est demandé pour le moment." },
  { question: "Peut-on réserver un VTC pour partir tout de suite ?", answer: "Non. Un VTC se réserve toujours à l’avance, au moins une heure avant le départ sur Relais VTC. Un taxi, lui, peut être pris dans la rue ou à une station." },
  { question: "Où trouver un chauffeur avec Relais VTC ?", answer: "Chaque région a sa page, avec ses aéroports, ses gares et ses événements. Elle indique le nombre de chauffeurs réservables aujourd’hui, même quand il n’y en a pas encore." },
];
