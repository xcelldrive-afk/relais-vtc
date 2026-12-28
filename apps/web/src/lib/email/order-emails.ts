/** E-mails des courses confirmées par XCELL (file de la migration 0118) : client, chauffeurs proches, XCELL. */
import { sqlOwner } from "@/lib/db";
import { bookingEmailsReady, CLIENT_WHY, DRIVER_WHY, emailDay, euros, plain, renderEmail, siteUrl, type Copy } from "./booking-emails";
import { sendBrevoBatch } from "./brevo";

export type OrderEmailKind = "order_confirmed" | "order_external" | "order_changed" | "order_cancelled" | "order_offer" | "order_alert";
export type OrderEmail = { id: string | number; kind: OrderEmailKind; to_email: string; to_name: string | null; company: string; reference: string; order_id: string; tracking_token: string | null; pickup_at: string | Date; pickup_address: string | null; dropoff_address: string | null; total_cents: string | number };

const COPY: Record<OrderEmailKind, (company: string) => Copy> = {
  order_confirmed: () => ({ subject: "Votre course est confirmée", title: "Votre course est confirmée", intro: "Relais VTC a confirmé votre course et vous attribue un chauffeur.", note: "Vous recevrez son nom, son téléphone et sa voiture dès qu'il sera désigné. Vous n'avez rien à faire.", button: "Suivre ma course" }),
  order_external: (c) => ({ subject: "Votre chauffeur est trouvé", title: "Votre chauffeur est trouvé", intro: `${c} assurera votre course. Votre prix et votre horaire ne changent pas.`, note: "Son téléphone et sa voiture sont sur la page de votre course.", button: "Voir mon chauffeur" }),
  order_changed: () => ({ subject: "Nous changeons votre chauffeur", title: "Votre course reste confirmée", intro: "Le chauffeur prévu a un empêchement. Relais VTC en désigne un autre.", note: "Votre prix et votre horaire ne changent pas. Vous recevrez ses coordonnées dès qu'il sera désigné.", button: "Suivre ma course" }),
  order_cancelled: () => ({ subject: "Votre course n'aura pas lieu", title: "Votre course n'aura pas lieu", intro: "Malgré nos recherches, nous n'avons pas trouvé de chauffeur pour ce trajet. Nous en sommes désolés.", note: "Vous n'avez rien à payer.", button: "Voir ma réservation" }),
  order_offer: () => ({ subject: "Course à prendre près de chez toi", title: "Course à prendre", intro: "Un client a une course confirmée près de chez toi. Le premier chauffeur qui accepte la prend.", button: "Voir et répondre" }),
  order_alert: () => ({ subject: "Course à attribuer", title: "Course à attribuer", intro: "Un client a une course confirmée par XCELL. Vérifie qu'un chauffeur la prend, ou trouves-en un.", button: "Ouvrir la course" }),
};

export function composeOrderEmail(r: OrderEmail, site: string) {
  const client = !["order_offer", "order_alert"].includes(r.kind), facts: [string, string][] = [["Date", emailDay(new Date(r.pickup_at))]];
  if (client && r.pickup_address) facts.push(["Départ", plain(r.pickup_address)]);
  if (client && r.dropoff_address) facts.push(["Arrivée", plain(r.dropoff_address)]);
  if (r.kind !== "order_cancelled") facts.push(["Prix", euros(r.total_cents)]);
  facts.push(["Référence", r.reference]);
  const link = r.kind === "order_offer" ? `${site}/espace/propositions/xcell/${r.order_id}` : r.kind === "order_alert" ? `${site}/admin/courses/${r.order_id}` : r.tracking_token ? `${site}/suivi/${encodeURIComponent(r.tracking_token)}` : site;
  return renderEmail(COPY[r.kind](plain(r.company)), facts, link, client ? CLIENT_WHY : r.kind === "order_offer" ? DRIVER_WHY : "Message réservé à l'administration de Relais VTC.");
}

export async function flushOrderEmails(deps: { fetchFn?: typeof fetch } = {}): Promise<number> {
  const site = siteUrl();
  if (!site || !bookingEmailsReady()) return 0;
  let rows: OrderEmail[];
  try { rows = (await sqlOwner()`SELECT * FROM app.claim_order_emails()`) as OrderEmail[]; } catch (e) { if ((e as { code?: string }).code === "42883") return 0; throw e; }
  let sent = 0;
  for (const r of rows) {
    if (!(await sendBrevoBatch({ ...composeOrderEmail(r, site), to: [{ email: r.to_email, name: r.to_email }] }, deps.fetchFn))) continue;
    await sqlOwner()`SELECT app.order_email_sent(${r.id})`;
    sent += 1;
  }
  return sent;
}
