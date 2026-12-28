/**
 * Droits RGPD d'un client du chauffeur : accès (export JSON de ses données) et effacement.
 * L'effacement passe par app.client_erase (migration 0018) : les factures restent (obligation comptable).
 */
import { STATUS_LABELS } from "@/lib/booking-labels";
import type { ClientDetail } from "@/lib/clients";
import { withUser } from "@/lib/db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const euros = (c: number) => (c / 100).toFixed(2).replace(".", ",");

export function clientExport(c: ClientDetail, company: string, now: Date = new Date()) {
  return {
    exporte_le: now.toISOString(),
    responsable_du_traitement: company,
    client: { nom: c.fullName, telephone: c.phone, email: c.email, societe: c.company, adresse_facturation: c.billingAddress ?? null, siren: c.billingSiret ?? null, notes: c.notes },
    courses: c.history.map((r) => ({
      reference: r.reference, date: r.pickupAt.toISOString(), depart: r.pickupAddress, arrivee: r.dropoffAddress,
      etat: STATUS_LABELS[r.status] ?? r.status, prix_ttc_euros: euros(r.totalCents),
    })),
  };
}

export function exportFileName(name: string, now: Date = new Date()): string {
  const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "client";
  return `donnees-client-${slug}-${now.toISOString().slice(0, 10)}.json`;
}

export async function eraseClient(driverId: string, clientId: string): Promise<"ok" | "not_found" | "upcoming"> {
  if (!UUID.test(clientId)) return "not_found";
  try {
    await withUser(driverId, (sql) => [sql`SELECT app.client_erase(${clientId})`]);
    return "ok";
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P0001") return "upcoming";
    if (code === "P0002") return "not_found";
    throw e;
  }
}
