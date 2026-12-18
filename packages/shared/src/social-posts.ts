/**
 * Calendrier de publications (Kit Business VTC Pro) : 4 publications, une par semaine, pour les réseaux sociaux
 * ou la fiche Google, avec le lien de la page du chauffeur. Vouvoiement, aucune promesse invérifiable (ni note, ni prix).
 */
import { toParisLocal } from "./paris-time";

export type SocialPostContext = { company: string; city: string | null; pageUrl: string; vehicle: string | null };
export type SocialPost = { weekOf: string; title: string; text: string };

const THEMES: { title: string; text: (c: SocialPostContext, where: string) => string }[] = [
  {
    title: "Gare et aéroport",
    text: (c, where) =>
      `Un train tôt le matin ou un vol en fin de soirée ? ${c.company} vous conduit à la gare et à l'aéroport${where}, à l'heure convenue. Réservez votre trajet ici : ${c.pageUrl}`,
  },
  {
    title: "Le prix avant de réserver",
    text: (c, where) =>
      `Chauffeur privé${where} : vous voyez le prix de votre trajet avant de réserver, et il ne change pas ensuite. Faites le calcul en ligne : ${c.pageUrl}`,
  },
  {
    title: "Sorties et soirées",
    text: (c, where) =>
      `Dîner, concert, mariage${where} : laissez la voiture au garage et rentrez sereinement. Réservez votre chauffeur ${c.company} à l'avance : ${c.pageUrl}`,
  },
  {
    title: "Déplacements professionnels",
    text: (c, where) =>
      `Rendez-vous clients, séminaires, visiteurs à accueillir${where} : ${c.company} vous conduit à l'heure et vous remet une facture pour chaque course. Réservation : ${c.pageUrl}`,
  },
  {
    title: "Suivi de votre course",
    text: (c, where) =>
      `Avec ${c.company}${where}, vous recevez un lien pour suivre votre course : confirmation, chauffeur en route, arrivée. Réservez ici : ${c.pageUrl}`,
  },
  {
    title: "Votre chauffeur",
    text: (c, where) =>
      `Je suis votre chauffeur privé${where}${c.vehicle ? `, au volant d'une ${c.vehicle}` : ""}. Trajets en ville, gares, aéroports et longues distances, sur réservation : ${c.pageUrl}`,
  },
];

const DAY = 86_400_000;
const EPOCH_MONDAY = Date.UTC(1970, 0, 5);

/** Lundi (date de Paris, AAAA-MM-JJ) de la semaine qui contient `d`. */
function mondayOf(d: Date): number {
  const [y, m, day] = toParisLocal(d).slice(0, 10).split("-").map(Number) as [number, number, number];
  const t = Date.UTC(y, m - 1, day);
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  return t - dow * DAY;
}

export function socialPosts(ctx: SocialPostContext, now: Date = new Date()): SocialPost[] {
  const first = mondayOf(now);
  const where = ctx.city ? ` à ${ctx.city}` : "";
  return Array.from({ length: 4 }, (_, i) => {
    const monday = first + i * 7 * DAY;
    const week = Math.round((monday - EPOCH_MONDAY) / (7 * DAY));
    const theme = THEMES[week % THEMES.length]!;
    return { weekOf: new Date(monday).toISOString().slice(0, 10), title: theme.title, text: theme.text(ctx, where) };
  });
}
