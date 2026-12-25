/**
 * Tâche planifiée du soir (Vercel Cron, voir vercel.json) : rappels « Demain : N courses » et pièces qui expirent.
 * Protégée par CRON_SECRET (Vercel envoie « Authorization: Bearer <CRON_SECRET> ») ; sans clé configurée, fermée.
 * Reprend aussi les e-mails de réservation qui n'ont pas pu partir (migration 0092).
 * Sans doublon : la base note chaque rappel envoyé (migration 0023), on peut donc la relancer sans risque.
 */
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sqlOwner } from "@/lib/db";
import { flushBookingEmails } from "@/lib/email/booking-emails";

export const dynamic = "force-dynamic";

function authorized(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header ?? "");
  return got.length === expected.length && timingSafeEqual(got, expected);
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 16) return NextResponse.json({ ok: false, erreur: "Tâche planifiée non configurée" }, { status: 503 });
  if (!authorized(req.headers.get("authorization"), secret)) return NextResponse.json({ ok: false }, { status: 401 });
  const [r] = (await sqlOwner()`SELECT * FROM app.send_daily_reminders()`) as { rides_reminders: number; document_reminders: number }[];
  // Une panne d'e-mail ne doit pas faire passer les rappels, déjà envoyés, pour un échec.
  const emails = await flushBookingEmails().catch(() => 0);
  return NextResponse.json({ ok: true, courses: Number(r?.rides_reminders ?? 0), pieces: Number(r?.document_reminders ?? 0), emails });
}
