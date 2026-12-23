"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { field, type FormState } from "@/lib/form-state";
import { isDriverPilot } from "@/lib/pilot-config";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function sendPilotOffer(_prev: FormState, form: FormData): Promise<FormState> {
  if (!isDriverPilot(process.env)) notFound();
  const adminId = await adminIdOrNotFound();
  const ref = field(form, "reference");
  const driver = field(form, "driver");
  const commission = field(form, "commission");
  const net = field(form, "net");
  if (!/^RV-[0-9]{4}-[0-9]{6}$/.test(ref) || !uuid.test(driver) || !/^(0|[5-9][0-9]{2}|1[0-9]{3}|2000)$/.test(commission) ||
      !/^\d{1,15}$/.test(net) || field(form, "ack") !== "on") return { error: "Vérifie la course, le destinataire et la rémunération avant d’envoyer." };

  let status: unknown;
  try {
    const [rows] = await withUser(adminId, (sql) => [
      sql`SELECT app.admin_create_dispatch_offer(${ref}, ${driver}::uuid, ${commission}::int, ${net}::bigint) AS status`,
    ]);
    status = rows[0]?.status;
  } catch {
    return { error: "Impossible de confirmer l’envoi. Actualise la page avant de réessayer." };
  }
  revalidatePath("/admin/dispatch/agenda");
  if (status === "sent") return { info: "Offre interne publiée. La course n’est pas encore attribuée." };
  if (status === "price_changed") return { error: "Le montant a changé. Vérifie le nouveau montant avant de réessayer." };
  if (status === "ineligible") return { error: "Le chauffeur ne répond plus à tous les critères." };
  return { error: "Cette course n’est plus disponible pour une nouvelle offre." };
}

export async function releaseExpiredPilotOffer(_prev: FormState, form: FormData): Promise<FormState> {
  if (!isDriverPilot(process.env)) notFound();
  const adminId = await adminIdOrNotFound();
  const ref = field(form, "reference");
  const offerId = field(form, "offerId");
  if (!/^RV-[0-9]{4}-[0-9]{6}$/.test(ref) || !uuid.test(offerId)) return { error: "Offre non reconnue." };

  let released: boolean;
  try {
    const [rows] = await withUser(adminId, (sql) => [
      sql`SELECT app.admin_release_expired_dispatch_offer(${ref}, ${offerId}::uuid) AS released`,
    ]);
    released = rows[0]?.released === true;
  } catch {
    return { error: "Clôture non confirmée. Actualise la page avant de réessayer." };
  }
  revalidatePath("/admin/dispatch/agenda");
  return released ? { info: "Offre clôturée. Tu peux choisir un autre chauffeur." } : { error: "Cette offre n’est plus clôturable depuis cet écran." };
}
