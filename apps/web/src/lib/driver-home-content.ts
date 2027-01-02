/** Textes de l'accueil chauffeur (tutoiement). L'exemple de partage est calculé avec la même fonction que l'appli. */
import { computeSplit, PLATFORM_FEE_BP } from "@relais/shared";
import type { Faq } from "@/lib/local-content";

export const DRIVER_PILLARS = [
  ["Ton espace, à ton nom", "Ta page de réservation, tes clients, ton agenda synchronisé avec Google Agenda, ton véhicule, tes tarifs et le prix de tes options."],
  ["Partage tes courses", "Tu ne peux pas assurer une course ? Partage-la à un collègue de confiance et choisis, pour chaque course, une commission de 5 à 20 % ou aucune."],
  ["Des partenaires qui t’apportent des clients", "Hôtels, restaurants, agences, concessionnaires, EHPAD, campings : ils réservent pour leurs clients, tu roules."],
] as const;

export const DRIVER_STEPS = [
  ["Tu crées la course", "Le simulateur calcule le prix avec tes tarifs et tes options."],
  ["Tu la partages", "À un collègue précis ou à tout ton réseau. Il voit le trajet, pas ton fichier clients."],
  ["Il accepte et roule", "Le client suit la course. Tu restes informé à chaque étape."],
  ["Tu retrouves les montants", "Consulte la répartition prévue et les documents de la course."],
] as const;

export const EXAMPLE = computeSplit({ totalCents: 7000, platformFeeBp: PLATFORM_FEE_BP.share, sharerCommissionBp: 1500 });

export const DRIVER_FAQ: Faq[] = [
  { question: "Qui voit mes clients quand je partage une course ?", answer: "Le collègue qui accepte reçoit seulement ce qu’il faut pour rouler : l’horaire, les adresses, le nom et le téléphone du passager. Ton fichier clients reste à toi." },
  { question: "Un collègue peut-il repartager ma course ?", answer: "Non. Une course déjà partagée ne se repartage pas." },
  { question: "Qui fixe les prix ?", answer: "Toi. Tu règles ta grille, tes options et tes majorations. Le prix confirmé à un client ne bouge plus, même si tu changes tes tarifs ensuite." },
  { question: "Que faut-il pour s’inscrire ?", answer: "Un compte et une fiche complète. Relais VTC la vérifie avant de te rendre réservable." },
];
