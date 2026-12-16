"use server";

import { redirect } from "next/navigation";
import { driverIdOrRedirect } from "@/lib/driver-guard";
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
  const commissionBp = Math.round(Number(field(form, "commission").replace(",", ".")) * 100);
  try {
    await shareBooking(driverId, { bookingId, toDriverId: toColleague ? colleagueId : null, commissionBp });
  } catch (e) {
    if (e instanceof ShareError) return { error: SHARE_MESSAGES[e.reason] ?? "Partage impossible." };
    throw e;
  }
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
