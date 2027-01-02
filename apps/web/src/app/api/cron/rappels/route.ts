/**
 * Tâche planifiée du soir (Vercel Cron, voir vercel.json) : rappels « Demain : N courses » et pièces qui expirent.
 * Protégée par CRON_SECRET (Vercel envoie « Authorization: Bearer <CRON_SECRET> ») ; sans clé configurée, fermée.
 * Reprend aussi les e-mails de réservation qui n'ont pas pu partir (migration 0092).
 * Efface aussi les données personnelles arrivées en fin de conservation (migration 0114, docs/release/conservation-donnees.md).
 * Sans doublon : la base note chaque rappel envoyé (migration 0023), on peut donc la relancer sans risque.
 */
import * as Sentry from "@sentry/nextjs";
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
  // Un échec est signalé (surveillance) sans annuler les rappels ; la base reprendra le lendemain.
  const erased = await sqlOwner()`SELECT * FROM app.erase_old_data()`.then((rows) => {
    const e = (rows as { requests: number; clients: number }[])[0];
    return { demandes: Number(e?.requests ?? 0), clients: Number(e?.clients ?? 0) };
  }).catch((e: unknown) => { Sentry.captureException(e); return null; });
  await sqlOwner()`SELECT app.erase_old_orders()`.catch((e: unknown) => { if ((e as { code?: string }).code !== "42883") Sentry.captureException(e); });
  // Adresses enregistrées sans usage depuis 3 ans (migration 0120) ; 42883 : fonction pas encore installée.
  await sqlOwner()`SELECT app.erase_old_places()`.catch((e: unknown) => { if ((e as { code?: string }).code !== "42883") Sentry.captureException(e); });
  // Paires aller-retour de plus d'un an (migration 0122).
  await sqlOwner()`SELECT app.erase_old_round_trips()`.catch((e: unknown) => { if ((e as { code?: string }).code !== "42883") Sentry.captureException(e); });
  // Ne conserver aucun point devenu inutile au-delà du nettoyage quotidien.
  await sqlOwner()`SELECT app.driver_gps_cleanup()`.catch((e: unknown) => { if ((e as { code?: string }).code !== "42883") Sentry.captureException(e); });
  await sqlOwner()`SELECT app.gps_test_cleanup()`.catch((e: unknown) => { if ((e as { code?: string }).code !== "42883") Sentry.captureException(e); });
  return NextResponse.json({ ok: true, courses: Number(r?.rides_reminders ?? 0), pieces: Number(r?.document_reminders ?? 0), emails, effaces: erased });
}
