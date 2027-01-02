/**
 * E-mails d'une réservation en ligne (file de la migration 0092) : demande reçue, confirmée, déplacée ou annulée, puis facture disponible.
 * Tâche serveur : adresses et textes sont lus au moment de l'envoi, rien n'est journalisé.
 */
import { timeLabel } from "@/lib/booking-labels";
import { sqlOwner } from "@/lib/db";
import { isDriverPilot } from "@/lib/pilot-config";
import { sendBrevoBatch } from "./brevo";

export type BookingEmailKind = "driver_request" | "driver_cancelled" | "client_received" | "client_confirmed" | "client_cancelled" | "client_rescheduled" | "client_alternatives" | "client_invoice" | "driver_issue" | "client_issue_answer" | "driver_confirmed" | "client_relay" | "client_driver_found" | "client_series" | "driver_series";
export type BookingEmail = {
  id: string | number; kind: BookingEmailKind; to_email: string; to_name: string | null; company: string; reference: string; booking_id: string;
  tracking_token: string | null; pickup_at: string | Date; pickup_address: string | null; dropoff_address: string | null; total_cents: string | number | null;
};

export const siteUrl = (): string | null => {
  const url = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") ?? "";
  return /^https:\/\/[a-z0-9.-]+$/i.test(url) ? url : null;
};

/** Vrais e-mails : clé, expéditeur et adresse du site définis, jamais sur le pilote. */
export const bookingEmailsReady = (): boolean =>
  Boolean(process.env.BREVO_API_KEY && process.env.NOTIFY_FROM_EMAIL && siteUrl()) && !isDriverPilot(process.env);

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Un texte saisi par un inconnu ne doit pas devenir un lien cliquable dans l'e-mail d'un autre. */
export const plain = (s: string) => s.replace(/https?:\/\/|www\./gi, "").replace(/([a-z0-9])\.(?=[a-z]{2,}(?:\/|\b))/gi, "$1 ").replace(/\s+/g, " ").trim().slice(0, 160);
export const euros = (cents: string | number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(Number(cents) / 100);

export type Copy = { subject: string; title: string; intro: string; note?: string; button: string };
const COPY: Record<BookingEmailKind, (company: string) => Copy> = {
  driver_request: () => ({ subject: "Nouvelle demande de réservation", title: "Nouvelle demande de réservation", intro: "Un client t'a envoyé une demande depuis ta page. Réponds-lui vite.", button: "Voir et répondre" }),
  driver_cancelled: () => ({ subject: "Course annulée par le client", title: "Course annulée par le client", intro: "Ton client a annulé sa course. Le créneau est de nouveau libre.", button: "Voir la course" }),
  client_received: (c) => ({ subject: "Votre demande est bien reçue", title: "Votre demande est bien reçue", intro: `${c} a reçu votre demande de trajet.`, note: "La prise en charge n'est pas encore confirmée. Vous recevrez un e-mail dès la réponse du chauffeur.", button: "Suivre ma demande" }),
  client_confirmed: (c) => ({ subject: "Votre course est confirmée", title: "Votre course est confirmée", intro: `Votre course avec ${c} est confirmée.`, button: "Suivre ma course" }),
  client_cancelled: (c) => ({ subject: "Votre course n'aura pas lieu", title: "Votre course n'aura pas lieu", intro: `${c} ne peut pas assurer ce trajet. Votre réservation est annulée.`, note: "Vous pouvez faire une nouvelle demande auprès d'un autre chauffeur.", button: "Voir ma réservation" }),
  client_rescheduled: (c) => ({ subject: "Nouvel horaire pour votre course", title: "Nouvel horaire pour votre course", intro: `${c} a modifié l'heure de votre course.`, note: "Si cet horaire ne vous convient pas, contactez votre chauffeur depuis la page de suivi.", button: "Voir ma course" }),
  client_alternatives: (c) => ({ subject: "Votre chauffeur n'a pas encore répondu", title: "Pas encore de réponse", intro: `${c} n'a pas encore répondu à votre demande. Elle reste valable.`, note: "Vous pouvez aussi choisir un autre chauffeur et voir son prix pour le même trajet. Votre première demande sera alors annulée.", button: "Voir d'autres chauffeurs" }),
  client_invoice: (c) => ({ subject: "Votre facture est disponible", title: "Votre facture est disponible", intro: `Votre course avec ${c} est terminée. Merci pour votre confiance.`, note: "Vous pouvez télécharger la facture et donner votre avis depuis la page de votre course.", button: "Voir ma facture" }),
  driver_confirmed: () => ({ subject: "Nouvelle course confirmée", title: "Nouvelle course confirmée", intro: "Un client a réservé un créneau où tu es libre. La course est confirmée : il compte sur toi.", note: "Tu ne peux pas la faire ? Passe-la à tes collègues depuis la fiche de la course, le plus tôt possible.", button: "Voir la course" }),
  client_driver_found: (c) => ({ subject: "Votre chauffeur est trouvé", title: "Votre chauffeur est trouvé", intro: `${c} assurera votre course. Votre prix et votre horaire ne changent pas.`, note: "Son téléphone et sa voiture sont sur la page de votre course.", button: "Voir mon chauffeur" }),
  client_relay: (c) => ({ subject: "Nous cherchons encore votre chauffeur", title: "Nous cherchons encore votre chauffeur", intro: `${c} ne peut plus faire votre course et l'a proposée à ses collègues. Aucun ne l'a encore prise.`, note: "La recherche continue. Vous pouvez aussi choisir vous-même un autre chauffeur et voir son prix.", button: "Choisir un autre chauffeur" }),
  client_series: (c) => ({ subject: "Vos trajets sont enregistrés", title: "Vos trajets sont enregistrés", intro: `${c} a reçu vos trajets répétés.`, note: "Chaque course se suit, se modifie et s'annule séparément dans Mes réservations.", button: "Voir mes réservations" }),
  driver_series: () => ({ subject: "Un client répète son trajet", title: "Un client répète son trajet", intro: "Un client a réservé plusieurs fois le même trajet.", note: "Les courses « à confirmer » attendent ta réponse. Tu ne peux pas en faire une ? Passe-la à tes collègues depuis sa fiche.", button: "Voir la première course" }),
  driver_issue: () => ({ subject: "Un client attend ta réponse", title: "Un client attend ta réponse", intro: "Ton client a signalé un problème sur une course. Son message est sur la fiche de la course.", button: "Lire et répondre" }),
  client_issue_answer: (c) => ({ subject: "Une réponse à votre demande", title: "Vous avez une réponse", intro: `Votre demande au sujet de votre course avec ${c} a reçu une réponse.`, note: "Vous pouvez la lire et y répondre depuis la page de votre course.", button: "Lire la réponse" }),
};

/** Courses d'une série (migration 0121), pour un seul e-mail au lieu d'un par course. */
export type SeriesMailRide = { pickup_at: string | Date; confirmed: boolean; total_cents: string | number };
export function composeSeriesEmail(r: BookingEmail, rides: SeriesMailRide[], site: string): { subject: string; text: string; html: string } {
  const driver = r.kind === "driver_series", facts: [string, string][] = [];
  if (!driver && r.pickup_address) facts.push(["Départ", plain(r.pickup_address)]);
  if (!driver && r.dropoff_address) facts.push(["Arrivée", plain(r.dropoff_address)]);
  for (const x of rides) facts.push([x.confirmed ? "Confirmée" : driver ? "À confirmer" : "En attente", `${emailDay(new Date(x.pickup_at))}, ${euros(x.total_cents)}`]);
  facts.push(["Total", euros(rides.reduce((s, x) => s + Number(x.total_cents), 0))]);
  return renderEmail(COPY[r.kind](plain(r.company)), facts, driver ? `${site}/espace/courses/${r.booking_id}` : `${site}/passager/courses`, driver ? DRIVER_WHY : CLIENT_WHY);
}

export function composeBookingEmail(r: BookingEmail, site: string): { subject: string; text: string; html: string } {
  const driver = r.kind.startsWith("driver");
  const copy = COPY[r.kind](plain(r.company));
  const at = new Date(r.pickup_at);
  const link = driver ? `${site}/espace/courses/${r.booking_id}` : r.tracking_token ? `${site}/suivi/${encodeURIComponent(r.tracking_token)}` : site;
  const facts: [string, string][] = [["Date", emailDay(at)]];
  if (!driver && r.pickup_address) facts.push(["Départ", plain(r.pickup_address)]);
  if (!driver && r.dropoff_address) facts.push(["Arrivée", plain(r.dropoff_address)]);
  if (r.total_cents !== null && r.kind !== "client_cancelled" && r.kind !== "driver_cancelled" && r.kind !== "driver_issue" && r.kind !== "client_issue_answer") facts.push(["Prix", euros(r.total_cents)]);
  facts.push(["Référence", r.reference]);
  return renderEmail(copy, facts, link, driver ? DRIVER_WHY : CLIENT_WHY);
}

export const DRIVER_WHY = "Tu peux couper ces e-mails dans tes notifications.";
export const CLIENT_WHY = "Vous recevez cet e-mail car cette adresse a été indiquée lors de la réservation. Le lien de suivi est privé.";
/** Date complète : « demain » serait faux le jour où l'e-mail est lu. */
export function emailDay(at: Date): string {
  const day = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(at);
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} à ${timeLabel(at)}`;
}
export function renderEmail(copy: Copy, facts: [string, string][], link: string, why: string): { subject: string; text: string; html: string } {
  const text = ["Bonjour,", copy.intro, facts.map(([k, v]) => `${k} : ${v}`).join("\n"), copy.note, `${copy.button} : ${link}`, `${why}\nRelais VTC`].filter(Boolean).join("\n\n");
  const p = 'style="margin:0 0 16px;font-size:16px;line-height:1.5"';
  const html = `<!doctype html><html lang="fr"><body style="margin:0;padding:24px 16px;background:#F4F3EF;color:#12181D;font-family:Arial,sans-serif"><div style="max-width:520px;margin:0 auto;padding:28px 24px;background:#ffffff;border-radius:16px">`
    + `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25">${escapeHtml(copy.title)}</h1><p ${p}>${escapeHtml(copy.intro)}</p>`
    + `<table role="presentation" style="width:100%;margin:0 0 16px;border-collapse:collapse">${facts.map(([k, v]) => `<tr><td style="padding:8px 12px 8px 0;font-size:14px;color:#5B6570;vertical-align:top;white-space:nowrap">${k}</td><td style="padding:8px 0;font-size:16px;font-weight:bold">${escapeHtml(v)}</td></tr>`).join("")}</table>`
    + (copy.note ? `<p ${p}>${escapeHtml(copy.note)}</p>` : "")
    + `<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="display:inline-block;padding:14px 22px;border-radius:12px;background:#0E6B66;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none">${escapeHtml(copy.button)}</a></p>`
    + `<p style="margin:0;font-size:13px;line-height:1.5;color:#5B6570">${escapeHtml(why)}</p></div></body></html>`;
  return { subject: copy.subject, text, html };
}

/** Envoie les messages en attente. Un échec reste dans la file et repart plus tard (trois essais). */
export async function flushBookingEmails(deps: { fetchFn?: typeof fetch } = {}): Promise<number> {
  const site = siteUrl();
  if (!site || !bookingEmailsReady()) return 0;
  const rows = (await sqlOwner()`SELECT * FROM app.claim_email_batch()`) as BookingEmail[];
  let sent = 0;
  for (const r of rows) {
    const name = r.kind.startsWith("driver") ? plain(r.to_name ?? "") : "";
    const rides = r.kind.endsWith("_series") ? ((await sqlOwner()`SELECT * FROM app.series_rides(${r.booking_id}::uuid)`) as SeriesMailRide[]) : null;
    const ok = await sendBrevoBatch({ ...(rides ? composeSeriesEmail(r, rides, site) : composeBookingEmail(r, site)), to: [{ email: r.to_email, name: name || r.to_email }] }, deps.fetchFn);
    if (!ok) continue;
    await sqlOwner()`SELECT app.email_sent(${r.id})`;
    sent += 1;
  }
  return sent;
}
