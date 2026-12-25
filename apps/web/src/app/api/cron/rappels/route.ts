/**
 * Tâche planifiée du soir (Vercel Cron, voir vercel.json) : rappels « Demain : N courses » et pièces qui expirent.
 * Protégée par CRON_SECRET (Vercel envoie « Authorization: Bearer <CRON_SECRET> ») ; sans clé configurée, fermée.
 * Reprend aussi les e-mails de réservation qui n'ont pas pu partir (migration 0092).
 * Sans doublon : la base note chaque rappel envoyé (migration 0023), on peut donc la relancer sans risque.
 */
import { NextResponse } from "next/server";
import { cronRefusal } from "@/lib/cron-auth";
import { sqlOwner } from "@/lib/db";
import { flushBookingEmails } from "@/lib/email/booking-emails";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const refusal = cronRefusal(req);
  if (refusal) return refusal;
  const [r] = (await sqlOwner()`SELECT * FROM app.send_daily_reminders()`) as { rides_reminders: number; document_reminders: number }[];
  // Une panne d'e-mail ne doit pas faire passer les rappels, déjà envoyés, pour un échec.
  const emails = await flushBookingEmails().catch(() => 0);
  return NextResponse.json({ ok: true, courses: Number(r?.rides_reminders ?? 0), pieces: Number(r?.document_reminders ?? 0), emails });
}
