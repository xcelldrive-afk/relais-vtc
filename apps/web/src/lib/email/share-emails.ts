/**
 * E-mail « Nouvelle course disponible » envoyé aux chauffeurs notifiés d'un partage.
 * Tâche serveur : les destinataires sont lus avec le rôle propriétaire (un chauffeur ne lit jamais l'adresse d'un collègue).
 */
import { sqlOwner } from "@/lib/db";
import { sendBrevoBatch } from "./brevo";

/**
 * Minimisation : l'e-mail reste dans les boîtes de tous les chauffeurs notifiés, donc il ne porte que la date, l'heure
 * et le montant ; les adresses du client se voient dans l'appli, après connexion.
 * Le texte de la notification a la forme « {date} · {départ} → {arrivée} · pour toi {net} ».
 */
export function emailSummary(body: string): string {
  const parts = body.split(" · ");
  if (parts.length < 3) return "une course est disponible";
  return `${parts[0]} · ${parts[parts.length - 1]}`;
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function sendNewOfferEmails(shareId: string, deps: { fetchFn?: typeof fetch } = {}): Promise<{ sent: number }> {
  if (!process.env.BREVO_API_KEY || !process.env.NOTIFY_FROM_EMAIL) return { sent: 0 };
  const sql = sqlOwner();
  const rows = (await sql`
    SELECT p.email, p.display_name, n.body
    FROM app.notifications n JOIN app.profiles p ON p.id = n.recipient_id
    WHERE n.share_id = ${shareId} AND n.kind = 'new_offer' AND p.email IS NOT NULL`) as { email: string; display_name: string; body: string }[];
  if (rows.length === 0) return { sent: 0 };

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const link = `${site}/espace/propositions`;
  const detail = emailSummary(rows[0]!.body);
  const text = `Bonjour,\n\nUn collègue te propose une course : ${detail}.\n\nVoir et accepter : ${link}\n\nLe premier qui accepte prend la course.\n\nRelais VTC`;
  const html = `<p>Bonjour,</p><p>Un collègue te propose une course :<br><strong>${escapeHtml(detail)}</strong></p><p><a href="${escapeHtml(link)}">Voir et accepter la course</a></p><p>Le premier qui accepte prend la course.</p><p>Relais VTC</p>`;

  const sent = await sendBrevoBatch(
    { subject: "Nouvelle course disponible", text, html, to: rows.map((r) => ({ email: r.email, name: r.display_name })) },
    deps.fetchFn,
  );
  return { sent };
}
