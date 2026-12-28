/** Page « Hôtels, conciergeries, tour-opérateurs ». Uniquement ce que l'appli fait aujourd'hui. Statut des apporteurs à valider par l'avocat avant toute mise en avant. */
import type { Faq } from "@/lib/local-content";

export const PARTNERS_PATH = "/partenaires";

export const PARTNER_PROFILES = [
  { name: "Hôtels et résidences", need: "Un client descend avec ses valises et son train part dans une heure.", today: ["Un QR code à la réception, vers la page de réservation du chauffeur.", "Votre client voit le prix, réserve et suit sa course sur son téléphone.", "Votre équipe n’avance pas d’argent et ne saisit rien."] },
  { name: "Conciergeries", need: "Vous réservez pour quelqu’un d’autre, avec des consignes précises.", today: ["Un lien à votre nom : chaque demande qui en vient vous est rattachée.", "Un message pour les consignes : accueil, étage, siège enfant, bagages.", "Une page privée avec les courses du mois et leur état."] },
  { name: "Tour-opérateurs et agences", need: "Vous avez des arrivées groupées, sur plusieurs vols.", today: ["Une demande par véhicule, avec le vol et le nombre de passagers.", "Des vans jusqu’à huit passagers quand un chauffeur en a un.", "Un prix connu avant chaque course, pour préparer vos devis."] },
] as const;

export const PARTNER_STEPS = [
  ["Vous nous appelez", "Votre établissement, votre ville et le nombre de courses que vous imaginez."],
  ["Un chauffeur vous est présenté", "Vérifié par Relais VTC et réservable dans votre ville. Sans chauffeur sur place, nous vous le disons."],
  ["Vous recevez votre lien", "Un lien et un QR code à votre nom, plus une page privée pour suivre le mois."],
] as const;

export const PARTNER_FAQ: Faq[] = [
  { question: "Faut-il créer un compte ?", answer: "Non. Le chauffeur vous ajoute comme partenaire et vous envoie un lien privé. Gardez-le pour vous : il ouvre le suivi de vos courses." },
  { question: "Qui facture le client ?", answer: "Le chauffeur, qui réalise la course. Vous ne facturez pas de transport et vous n’encaissez rien pour lui." },
  { question: "Y a-t-il une commission ?", answer: "Elle se décide entre vous et le chauffeur, puis s’affiche sur votre page privée. Son cadre dépend de votre statut : voyez-le avec votre comptable avant de commencer." },
  { question: "Quelles données de nos clients voyons-nous ?", answer: "La date, l’état et le montant des courses venues de votre lien. Le téléphone et les adresses des passagers restent chez le chauffeur." },
  { question: "Et pour les déplacements de nos propres équipes ?", answer: "C’est un autre service : le compte entreprise, avec validation du prix par un référent et relevé mensuel." },
];
