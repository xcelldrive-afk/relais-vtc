"use server";

import { redirect } from "next/navigation";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { schedulePush } from "@/lib/push";
import { OFFER_GONE, SHARE_MESSAGES } from "@/lib/share-messages";
import { acceptOffer, ShareError } from "@/lib/sharing/shares";

export async function acceptOfferAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  let bookingId: string;
  try {
    ({ bookingId } = await acceptOffer(driverId, field(form, "shareId")));
  } catch (e) {
    if (e instanceof ShareError) return { error: SHARE_MESSAGES[e.reason] ?? "Acceptation impossible.", ...(OFFER_GONE.has(e.reason) && { gone: true }) };
    throw e;
  }
  schedulePush();
  redirect(`/espace/courses/${bookingId}?acceptee=1`);
}
