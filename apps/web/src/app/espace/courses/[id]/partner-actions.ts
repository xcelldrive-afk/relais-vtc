"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { PartnerLinkError, setBookingPartner } from "@/lib/partners";

const MESSAGES: Record<PartnerLinkError["reason"], string> = {
  closed: "La course est terminée ou annulée : son partenaire ne change plus.",
  partner: "Ce partenaire est désactivé ou n'est pas à toi.",
  not_found: "Course ou partenaire introuvable.",
};

export async function setBookingPartnerAction(bookingId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect();
  const partnerId = field(form, "partnerId");
  try {
    await setBookingPartner(driverId, bookingId, partnerId === "" ? null : partnerId);
  } catch (e) {
    if (e instanceof PartnerLinkError) return { error: MESSAGES[e.reason] };
    throw e;
  }
  revalidatePath(`/espace/courses/${bookingId}`);
  return { info: partnerId === "" ? "Partenaire retiré." : "Partenaire rattaché. Sa commission est figée sur cette course." };
}
