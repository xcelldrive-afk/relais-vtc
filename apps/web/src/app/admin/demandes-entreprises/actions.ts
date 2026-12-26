"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { bookBusinessRide, BusinessBookingError } from "@/lib/business-booking";
import { withUser } from "@/lib/db";
import { field, type FormState } from "@/lib/form-state";
import { hasFullApp } from "@/lib/pilot-config";

export async function seeRequest(org: string, id: string, _prev: FormState): Promise<FormState> {
  if (!hasFullApp(process.env)) notFound();
  const admin = await adminIdOrNotFound();
  const uuid = z.uuid();
  if (![org,id].every(v => uuid.safeParse(v).success)) return { error: "Demande invalide." };
  try {
    await withUser(admin, (sql) => [sql`SELECT app.admin_see_business_ops_request(${org}::uuid,${id}::uuid)`]);
  } catch {
    return { error: "Impossible de marquer cette demande comme vue. Actualise la page." };
  }
  revalidatePath("/admin/demandes-entreprises");
  return { info: "Demande marquée comme vue. Rien n’est réservé." };
}

export async function saveQuote(org: string, id: string, version: string | null, _prev: FormState, data: FormData): Promise<FormState> {
  if (!hasFullApp(process.env)) notFound();
  const admin = await adminIdOrNotFound();
  const uuid = z.uuid();
  if (![org,id,...(version === null ? [] : [version])].every(v => uuid.safeParse(v).success)) {
    return { error: "Demande invalide." };
  }
  const raw = data.get("amount");
  const parts = typeof raw === "string" ? /^(\d{1,6})(?:[,.](\d{1,2}))?$/.exec(raw.trim()) : null;
  const amount = parts ? Number(parts[1])*100 + Number((parts[2] ?? "").padEnd(2,"0")) : 0;
  if (amount < 1 || amount > 10000000) return { error: "Saisis un montant TTC compris entre 0,01 € et 100 000 €." };
  const expires = data.get("expires");
  if (typeof expires !== "string" || !z.iso.datetime({ local: true, precision: -1 }).safeParse(expires).success ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(expires)) {
    return { error: "Saisis une date et une heure d’expiration (heure de Paris)." };
  }
  try {
    await withUser(admin, (sql) => [
      sql`SELECT app.admin_save_business_quote(${org}::uuid,${id}::uuid,${version}::uuid,${amount}::integer,${expires}::timestamp)`,
    ]);
  } catch (e) {
    const code = typeof e === "object" && e !== null && "code" in e ? e.code : null;
    if (code === "40001") return { error: "Ce brouillon a été modifié. Actualise la page avant de réessayer." };
    if (code === "22023") return { error: "Choisis une échéance valide, après maintenant et avant le départ (heure de Paris)." };
    return { error: "Impossible d’enregistrer ce brouillon. Actualise la page." };
  }
  revalidatePath("/admin/demandes-entreprises");
  return { info: "Brouillon enregistré. Rien n’a été envoyé." };
}

export async function publishQuote(org: string, id: string, version: string, _prev: FormState, data: FormData): Promise<FormState> {
  if (!hasFullApp(process.env)) notFound();
  const admin = await adminIdOrNotFound();
  if (![org,id,version].every(v => z.uuid().safeParse(v).success)) return { error: "Demande invalide." };
  if (data.get("confirm") !== "yes") return { error: "Confirme la mise à disposition du devis." };
  try {
    await withUser(admin, (sql) => [
      sql`SELECT app.admin_publish_business_quote(${org}::uuid,${id}::uuid,${version}::uuid)`,
    ]);
  } catch (e) {
    const code = typeof e === "object" && e !== null && "code" in e ? e.code : null;
    if (code === "40001") return { error: "Le prix ou l’échéance a changé. Actualise la page avant de confirmer." };
    if (code === "22023") return { error: "Impossible de présenter ce devis : vérifie l’échéance et le centre de coûts." };
    return { error: "Impossible de présenter ce devis. Actualise la page." };
  }
  revalidatePath("/admin/demandes-entreprises");
  revalidatePath(`/entreprises/${org}/brouillons`);
  return { info: "Devis visible dans l’espace entreprise. Aucun trajet n’est réservé." };
}

const BOOK_MESSAGES: Record<BusinessBookingError["reason"], string> = {
  traveller: "La société doit d’abord indiquer le nom du voyageur dans son espace.",
  phone: "Vérifie le formulaire.",
  address: "Choisis le départ et l’arrivée dans les suggestions, en France.",
  past: "Le départ est passé. La société doit refaire une demande.",
  not_accepted: "La société n’a pas demandé de poursuivre ce devis.",
  not_driver: "Ton compte chauffeur doit être vérifié pour détenir cette course.",
  started: "Cette course a déjà commencé.",
  not_found: "Demande introuvable. Actualise la page.",
  form: "Vérifie le formulaire.",
};

/** Crée la course au prix du devis accepté, puis ouvre sa fiche : l’administrateur la fait ou la partage. */
export async function bookRide(org: string, id: string, _prev: FormState, data: FormData): Promise<FormState> {
  if (!hasFullApp(process.env)) notFound();
  const admin = await adminIdOrNotFound();
  if (![org,id].every(v => z.uuid().safeParse(v).success)) return { error: "Demande invalide." };
  let payload: unknown;
  try { payload = JSON.parse(field(data,"payload")); } catch { return { error: "Vérifie le formulaire." }; }
  let booking: string;
  try { booking = await bookBusinessRide(admin,org,id,payload); }
  catch (e) {
    if (e instanceof BusinessBookingError) return { error: BOOK_MESSAGES[e.reason] };
    throw e;
  }
  revalidatePath("/admin/demandes-entreprises");
  revalidatePath(`/entreprises/${org}/brouillons`);
  redirect(`/espace/courses/${booking}?nouvelle=1`);
}
