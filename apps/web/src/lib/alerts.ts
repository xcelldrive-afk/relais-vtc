import "server-only";
import { after } from "next/server";
import { bookingEmailsReady, flushBookingEmails } from "@/lib/email/booking-emails";
import { schedulePush } from "@/lib/push";

/** Prévient le téléphone du chauffeur et envoie les e-mails, après la réponse, sans jamais faire échouer l'action. */
export function scheduleAlerts(): void {
  schedulePush();
  if (!bookingEmailsReady()) return;
  const run = () => flushBookingEmails().then(() => undefined, (e: unknown) => console.error("[e-mail]", (e as Error).name));
  try { after(run); } catch { void run(); }
}
