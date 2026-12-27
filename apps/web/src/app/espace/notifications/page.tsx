import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { bookingEmailsReady } from "@/lib/email/booking-emails";
import { emailAlertsOn, listNotifications } from "@/lib/notifications";
import { pushPublicKey } from "@/lib/push";
import { PUSH_COOKIE } from "@/lib/push-cookie";
import { PushToggle } from "./push-toggle";
import { markAllReadAction, openNotificationAction, setEmailAlertsAction } from "./actions";

export const metadata: Metadata = { title: "Notifications" };

const when = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);

async function EmailAlerts() {
  await connection();
  const on = await emailAlertsOn(await driverIdOrRedirect());
  return (
    <form action={setEmailAlertsAction} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-raised p-4">
      <input type="hidden" name="on" value={on ? "non" : "oui"} />
      <div className="min-w-0 flex-1 basis-56">
        <h2 className="font-semibold">E-mails de réservation</h2>
        <p className="text-sm text-muted">{on ? "Activés : tu reçois un e-mail pour chaque demande faite sur ta page et pour chaque annulation du client." : "Coupés : tu vois les demandes seulement dans l'appli."}</p>
      </div>
      <button type="submit" className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold">{on ? "Couper" : "Activer"}</button>
    </form>
  );
}

async function List() {
  await connection();
  const items = await listNotifications(await driverIdOrRedirect());
  if (items.length === 0) return <p className="rounded-2xl border border-line bg-raised p-5 text-muted">Aucune notification pour l&apos;instant.</p>;
  return (
    <>
      {items.some((n) => !n.read) && (
        <form action={markAllReadAction}>
          <button type="submit" className="min-h-11 rounded-xl border border-line bg-raised px-4 text-sm font-semibold">
            Tout marquer comme lu
          </button>
        </form>
      )}
      <ul className="flex flex-col gap-2">
        {items.map((n) => (
          <li key={n.id}>
            <form action={openNotificationAction}>
              <input type="hidden" name="id" value={n.id} />
              <input type="hidden" name="link" value={n.link ?? ""} />
              <button type="submit" className={`flex w-full flex-col gap-1 rounded-2xl p-4 text-left ${n.read ? "bg-raised" : "border border-accent bg-accent-soft"}`}>
                <span className="flex items-center justify-between gap-3">
                  <span className="font-semibold">{n.title}</span>
                  <span className="shrink-0 whitespace-nowrap text-xs text-muted">{when(n.createdAt)}</span>
                </span>
                <span className="text-sm">{n.body}</span>
              </button>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}

export default async function NotificationsPage() {
  await connection(); // la clé publique dépend de l'environnement
  const pushKey = pushPublicKey();
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 py-6">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Notifications</h1>
      {pushKey && <PushToggle publicKey={pushKey} registered={(await cookies()).has(PUSH_COOKIE)} />}
      {bookingEmailsReady() && <Suspense fallback={null}><EmailAlerts /></Suspense>}
      <Suspense fallback={<RelaisLoader />}>
        <List />
      </Suspense>
    </main>
  );
}
