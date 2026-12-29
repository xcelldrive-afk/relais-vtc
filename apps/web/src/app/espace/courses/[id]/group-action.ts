"use server";

import { redirect } from "next/navigation";
import { shareGroup } from "@/lib/bookings/groups";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { hasFullApp } from "@/lib/pilot-config";
import { schedulePush } from "@/lib/push";
import { SHARE_MESSAGES } from "@/lib/share-messages";

/** Propose au réseau tous les autres véhicules du groupe. La base refuse un groupe qui n'est pas au chauffeur. */
export async function shareGroupAction(_prev: FormState, form: FormData): Promise<FormState> {
  const driverId = await driverIdOrRedirect(), bookingId = field(form, "bookingId"), raw = field(form, "commission"), percent = Number(raw);
  if (!/^\d{1,2}$/.test(raw) || (percent === 0 ? !hasFullApp(process.env) : percent < 5 || percent > 20)) return { error: "Choisis ta commission." };
  let n: number;
  try {
    n = await shareGroup(driverId, bookingId, percent * 100);
  } catch (e) {
    const code = (e as { code?: string }).code, text = (e as Error).message ?? "";
    if (code === "42501") return { error: /vérifiés/i.test(text) ? SHARE_MESSAGES.not_verified! : "Groupe introuvable." };
    if (code === "P0001" || code === "23505") return { error: "Une de ces courses ne peut plus être proposée. Recharge la page." };
    throw e;
  }
  if (n === 0) return { error: "Ces courses sont déjà proposées, ou partent dans moins d’une heure." };
  schedulePush();
  redirect(`/espace/courses/${bookingId}?partagees=${n}`);
}
