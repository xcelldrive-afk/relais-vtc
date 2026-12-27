"use server";

import { redirect } from "next/navigation";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { sendNewOfferEmails } from "@/lib/email/share-emails";
import { schedulePush } from "@/lib/push";
import { field, type FormState } from "@/lib/form-state";
import { SHARE_MESSAGES } from "@/lib/share-messages";
import { cancelShare, findColleagues, shareBooking, ShareError, type Colleague } from "@/lib/sharing/shares";

export async function searchColleaguesAction(q: string): Promise<Colleague[]> {
  const driverId = await driverIdOrRedirect();
  return findColleagues(driverId, q);
}

export async function shareAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  const bookingId = field(form, "bookingId");
  const toColleague = field(form, "target") === "colleague";
  const colleagueId = field(form, "colleagueId");
  if (toColleague && !colleagueId) return { error: "Choisis un collègue dans la liste." };
  const rawCommission = field(form, "commission");
  if (!/^\d{1,2}(?:[.,]\d{1,2})?$/.test(rawCommission)) return { error: "Choisis explicitement une commission pour cette course." };
  const commissionBp = Math.round(Number(rawCommission.replace(",", ".")) * 100);
  let shareId: string;
  try {
    ({ shareId } = await shareBooking(driverId, { bookingId, toDriverId: toColleague ? colleagueId : null, commissionBp }));
  } catch (e) {
    if (e instanceof ShareError) return { error: SHARE_MESSAGES[e.reason] ?? "Partage impossible." };
    throw e;
  }
  // Les notifications dans l'appli sont créées par la base ; l'e-mail est un plus qui ne bloque jamais le partage.
  await Promise.resolve()
    .then(() => sendNewOfferEmails(shareId))
    .catch((e: unknown) => console.error("[e-mail] notification de partage :", (e as Error).name));
  schedulePush();
  redirect(`/espace/courses/${bookingId}?partagee=1`);
}

export async function cancelShareAction(form: FormData): Promise<void> {
  const driverId = await driverIdOrRedirect();
  const bookingId = field(form, "bookingId");
  try {
    await cancelShare(driverId, field(form, "shareId"));
  } catch (e) {
    if (!(e instanceof ShareError)) throw e;
  }
  redirect(`/espace/courses/${bookingId}`);
}
