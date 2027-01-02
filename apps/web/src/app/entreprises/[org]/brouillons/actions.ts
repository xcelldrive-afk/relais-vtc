"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { scheduleAlerts } from "@/lib/alerts";
import { getCurrentUser } from "@/lib/auth";
import { BusinessBookingError, setTraveller } from "@/lib/business-booking";
import { withUser } from "@/lib/db";
import { field, type FormState } from "@/lib/form-state";
import { hasFullApp } from "@/lib/pilot-config";

const uuid = z.uuid();
const fields = z.object({
  center: uuid,
  date: z.iso.datetime({ local: true, precision: -1 }).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  pickup: z.string().min(3).max(200),
  dropoff: z.string().min(3).max(200),
  passengers: z.string().regex(/^[1-8]$/).transform(Number),
});

export async function saveDraft(org: string, id: string | null, _prev: FormState, form: FormData): Promise<FormState> {
  if (!hasFullApp(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?espace=entreprise");
  if (!user.emailVerified) return { error: "Vérifiez votre adresse e-mail." };
  if (!uuid.safeParse(org).success || (id !== null && !uuid.safeParse(id).success)) return { error: "Brouillon invalide." };
  const input = fields.safeParse(Object.fromEntries(
    ["center", "date", "pickup", "dropoff", "passengers"].map(k => [k, field(form, k)]),
  ));
  if (!input.success) return { error: "Vérifiez le centre, le trajet, le départ et le nombre de passagers (1 à 8)." };
  const { center, date, pickup, dropoff, passengers } = input.data;
  try {
    await withUser(user.id, (sql) => [
      sql`SELECT app.business_save_ride_draft(${org}::uuid,${id}::uuid,${center}::uuid,${date}::timestamp,${pickup},${dropoff},${passengers}::int)`,
    ]);
  } catch (e) {
    const { code, detail } = (e ?? {}) as { code?: string; detail?: string };
    if (code === "42501" || code === "P0002") return { error: "Ce brouillon n’est plus accessible avec votre compte." };
    if (code === "23514") return { error: "Cette demande est verrouillée. Actualisez la page pour voir son nouvel état." };
    if (code === "22023" && detail === "cost_center") return { error: "Choisissez un centre de coûts actif de cette société." };
    if (code === "22023" || code === "22008") return { error: "Choisissez un départ valide en heure de Paris, dans les 12 prochains mois." };
    return { error: "Enregistrement non confirmé. Actualisez avant de réessayer." };
  }
  revalidatePath(`/entreprises/${org}/brouillons`);
  return { info: "Brouillon enregistré. Aucune course n’est réservée." };
}

export async function reviewDraft(
  org: string, id: string, version: string, transition: "submit" | "return" | "approve" | "send",
  _prev: FormState, form: FormData,
): Promise<FormState> {
  if (!hasFullApp(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?espace=entreprise");
  if (!user.emailVerified) return { error: "Vérifiez votre adresse e-mail." };
  if (![org,id,version].every(v => uuid.safeParse(v).success) || !["submit","return","approve","send"].includes(transition)) {
    return { error: "Demande invalide." };
  }
  const note = transition === "return" ? field(form,"note") : null;
  if (note !== null && (note.length < 3 || note.length > 240)) return { error: "Précisez les corrections attendues (3 à 240 caractères)." };
  try {
    await withUser(user.id, (sql) => [
      transition === "send"
        ? sql`SELECT app.business_send_to_ops(${org}::uuid,${id}::uuid,${version}::uuid)`
        : sql`SELECT app.business_transition_ride_draft(${org}::uuid,${id}::uuid,${version}::uuid,${transition},${note})`,
    ]);
  } catch (e) {
    const { code, detail } = (e ?? {}) as { code?: string; detail?: string };
    if (code === "42501" || code === "P0002") return { error: "Cette action n’est pas accessible avec votre compte." };
    if (code === "40001" || code === "23514") return { error: "La demande a changé. Actualisez la page avant de décider." };
    if (detail === "pickup") return { error: "Le départ doit être futur pour poursuivre avec cette demande." };
    if (detail === "cost_center") return { error: "Le centre doit être actif pour poursuivre avec cette demande." };
    return { error: "Action non confirmée. Actualisez la page avant de réessayer." };
  }
  if (transition === "send") scheduleAlerts();
  revalidatePath(`/entreprises/${org}/brouillons`);
  return { info: "État mis à jour. Aucune course n’est réservée." };
}

export async function respondQuote(org: string, id: string, _prev: FormState, data: FormData): Promise<FormState> {
  if (!hasFullApp(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user || !user.emailVerified) notFound();
  if (![org,id].every(v => uuid.safeParse(v).success)) return { error: "Demande invalide." };
  const response = z.enum(["proceed","decline"]).safeParse(data.get("response"));
  if (!response.success) return { error: "Choisissez une réponse avant de confirmer." };
  try {
    await withUser(user.id, (sql) => [
      sql`SELECT app.business_respond_quote(${org}::uuid,${id}::uuid,${response.data}::text)`,
    ]);
  } catch (e) {
    const code = typeof e === "object" && e !== null && "code" in e ? e.code : null;
    if (code === "40001") return { error: "Une réponse est déjà enregistrée. Actualisez la page." };
    if (code === "22023") return { error: "Ce devis a expiré ou le centre de coûts a été archivé." };
    return { error: "Impossible d’enregistrer cette réponse." };
  }
  scheduleAlerts();
  revalidatePath(`/entreprises/${org}/brouillons`);
  revalidatePath("/admin/demandes-entreprises");
  return { info: response.data === "proceed" ? "Réponse enregistrée. Relais VTC est prévenu et va créer la course." : "Réponse enregistrée. Aucune course ne sera créée." };
}

const TRAVELLER_MESSAGES: Partial<Record<BusinessBookingError["reason"], string>> = {
  traveller: "Indiquez le nom du voyageur (2 à 120 caractères).",
  phone: "Numéro de téléphone illisible. Exemple : 06 12 34 56 78.",
  started: "La course a commencé ou elle est terminée : le voyageur ne change plus.",
  not_found: "Ce déplacement n’est pas accessible avec votre compte.",
};

export async function saveTraveller(org: string, id: string, _prev: FormState, data: FormData): Promise<FormState> {
  if (!hasFullApp(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user || !user.emailVerified) notFound();
  if (![org,id].every(v => uuid.safeParse(v).success)) return { error: "Demande invalide." };
  try { await setTraveller(user.id,org,id,field(data,"name"),field(data,"phone")); }
  catch (e) {
    if (e instanceof BusinessBookingError) return { error: TRAVELLER_MESSAGES[e.reason] ?? "Vérifiez le formulaire." };
    return { error: "Enregistrement non confirmé. Actualisez la page avant de réessayer." };
  }
  scheduleAlerts();
  revalidatePath(`/entreprises/${org}/brouillons`);
  revalidatePath("/admin/demandes-entreprises");
  return { info: "Voyageur enregistré." };
}
