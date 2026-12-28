/**
 * Relances des demandes sans réponse et des courses oubliées, à appeler toutes les 5 minutes par un planificateur. Sans doublon : la base note chaque relance.
 * Même clé que les rappels du soir ; sans clé configurée, fermée.
 */
import { NextResponse } from "next/server";
import { refreshCalendars } from "@/lib/calendar/import";
import { cronRefusal } from "@/lib/cron-auth";
import { flushBookingEmails } from "@/lib/email/booking-emails";
import { flushOrderEmails } from "@/lib/email/order-emails";
import { followOrders } from "@/lib/orders/orders";
import { flushPush } from "@/lib/push";
import { remindLeftOpen } from "@/lib/rides/left-open";
import { followUnanswered } from "@/lib/unanswered";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const refusal = cronRefusal(req);
  if (refusal) return refusal;
  const [r, courses, xcell] = await Promise.all([followUnanswered(), remindLeftOpen(), followOrders()]);
  // Les relances sont déjà notées : une panne d'envoi ne les fait pas passer pour un échec.
  const [pushes, emails, emailsXcell, agendas] = await Promise.all([flushPush().catch(() => 0), flushBookingEmails().catch(() => 0), flushOrderEmails().catch(() => 0), refreshCalendars().catch(() => 0)]);
  return NextResponse.json({ ok: true, chauffeurs: r.reminded, clients: r.told, courses, xcell, pushes, emails: emails + emailsXcell, agendas });
}
