/** Textes de la page « VTC pour les entreprises ». Uniquement ce que l'appli fait vraiment ; les chiffres viennent des règles communes. */
import { formatEuros, NO_SHOW_BP, noShowWaitMin, WAITING_SLICE_CENTS, WAITING_SLICE_MIN, waitingFreeMin, waitLabel } from "@relais/shared";
import type { Faq } from "@/lib/local-content";

export const BUSINESS_PATH = "/vtc-entreprise";

export const BUSINESS_STEPS = [
  ["Vous préparez le déplacement", "Date, trajet, nombre de passagers et centre de coûts."],
  ["Votre référent accepte le prix", "Relais VTC présente un prix TTC. Rien n’est réservé avant son accord."],
  ["Le chauffeur est réservé", "Vous indiquez le voyageur et suivez chaque étape en ligne."],
  ["Vous retrouvez tout en fin de mois", "Un relevé par centre de coûts, avec la facture de chaque course."],
] as const;

export const BUSINESS_ROLES = [
  ["Le réservant", "Prépare ses déplacements et indique le voyageur. Il ne voit ni les prix ni les demandes de ses collègues."],
  ["Le référent", "Valide les demandes, accepte ou décline chaque prix, suit les courses et télécharge le relevé."],
  ["Le voyageur", "N’a pas de compte à créer. Son nom et son téléphone vont au chauffeur de sa course, à personne d’autre."],
] as const;

export const BUSINESS_FAQ: Faq[] = [
  { question: "Comment ouvrir un compte entreprise ?", answer: "Créez votre accès, puis présentez votre société avec son nom et son SIRET. Relais VTC vérifie ces informations avant d’ouvrir votre espace." },
  { question: "Quand connaît-on le prix d’une course ?", answer: "Avant de la réserver. Le prix TTC est présenté au référent, qui l’accepte ou le décline. Une fois accepté, il ne change plus. Seule l’attente peut s’y ajouter." },
  { question: "Combien coûte l’attente ?", answer: `Les ${waitingFreeMin("")} premières minutes sont gratuites, ${waitingFreeMin("Aéroport")} à l’aéroport. Ensuite, ${formatEuros(WAITING_SLICE_CENTS)} par tranche de ${WAITING_SLICE_MIN} minutes entamée, que le chauffeur peut choisir de ne pas facturer.` },
  { question: "Et si le voyageur change ou ne vient pas ?", answer: `Son nom se modifie jusqu’au départ du chauffeur, qui est prévenu. S’il ne se présente pas, le chauffeur l’attend ${waitLabel(noShowWaitMin(""))}, ${waitLabel(noShowWaitMin("Gare"))} à la gare et ${waitLabel(noShowWaitMin("Aéroport"))} à l’aéroport. Ensuite, ${NO_SHOW_BP / 100} % du prix reste dû.` },
  { question: "Quels documents reçoit la comptabilité ?", answer: "Une facture par course terminée et un relevé mensuel par centre de coûts, en PDF ou dans un fichier pour tableur." },
  { question: "Que se passe-t-il si un vol ou un train a du retard ?", answer: "La nouvelle heure d’arrivée s’annonce depuis la page de suivi. Le chauffeur est prévenu, l’attente gratuite repart de cette heure et le prix de la course reste le même." },
];
