import "server-only";
import { after } from "next/server";
import { bookingEmailsReady, flushBookingEmails } from "@/lib/email/booking-emails";
import { flushOrderEmails } from "@/lib/email/order-emails";
import { refreshCalendars } from "@/lib/calendar/import";
import { schedulePush } from "@/lib/push";
import { remindLeftOpen } from "@/lib/rides/left-open";
import { followOrders } from "@/lib/orders/orders";
import { followUnanswered } from "@/lib/unanswered";

/** Prévient le téléphone du chauffeur et envoie les e-mails, après la réponse, sans jamais faire échouer l'action. */
export function scheduleAlerts(): void {
  schedulePush();
  if (!bookingEmailsReady()) return;
  const run = () => Promise.all([flushBookingEmails(), flushOrderEmails()]).then(() => undefined, (e: unknown) => console.error("[e-mail]", (e as Error).name));
  try { after(run); } catch { void run(); }
}

const FOLLOW_EVERY_MS = 60_000;
let followedAt = 0;

/**
 * Relances des demandes sans réponse et des courses oubliées. Vercel ne lance pas de tâche à la minute sur l'offre actuelle : les passages du client sur sa page
 * de suivi et la cloche des chauffeurs connectés les déclenchent aussi, une fois par minute au plus et par instance.
 */
export function scheduleFollowups(now: number = Date.now()): void {
  if (now - followedAt < FOLLOW_EVERY_MS) return;
  followedAt = now;
  const calendars = () => refreshCalendars().then(() => undefined, (e: unknown) => console.error("[agenda personnel]", (e as Error).name));
  try { after(calendars); } catch { void calendars(); }
  const run = () => Promise.all([followUnanswered(), remindLeftOpen(), followOrders()]).then(([r, open, orders]) => { if (r.reminded + r.told + open + orders > 0) scheduleAlerts(); }, (e: unknown) => console.error("[relances]", (e as Error).name));
  try { after(run); } catch { void run(); }
}
