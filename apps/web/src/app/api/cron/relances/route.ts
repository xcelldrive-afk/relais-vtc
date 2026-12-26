/**
 * Relances des demandes sans réponse et des courses oubliées, à appeler toutes les 5 minutes par un planificateur. Sans doublon : la base note chaque relance.
 * Même clé que les rappels du soir ; sans clé configurée, fermée.
 */
import { NextResponse } from "next/server";
import { cronRefusal } from "@/lib/cron-auth";
import { flushBookingEmails } from "@/lib/email/booking-emails";
import { flushPush } from "@/lib/push";
import { remindLeftOpen } from "@/lib/rides/left-open";
import { followUnanswered } from "@/lib/unanswered";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const refusal = cronRefusal(req);
  if (refusal) return refusal;
  const [r, courses] = await Promise.all([followUnanswered(), remindLeftOpen()]);
  // Les relances sont déjà notées : une panne d'envoi ne les fait pas passer pour un échec.
  const [pushes, emails] = await Promise.all([flushPush().catch(() => 0), flushBookingEmails().catch(() => 0)]);
  return NextResponse.json({ ok: true, chauffeurs: r.reminded, clients: r.told, courses, pushes, emails });
}
