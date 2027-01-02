import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RelaisLoader, RelaisMark } from "@/components/relais-mark";
import { SlideToConfirm } from "@/components/slide-to-confirm";
import { StepButton } from "./step-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { dayLabel, timeLabel } from "@/lib/booking-labels";
import { getBooking } from "@/lib/bookings/list";
import { getDashboard } from "@/lib/dashboard";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { paymentBlocksDeparture, paymentLabel } from "@/lib/payments/required-payment";
import { pilotPaymentStates } from "@/lib/payments/required-payment-server";
import { hasFullApp } from "@/lib/pilot-config";
import { drivingScreen } from "@/lib/rides/driving";
import { getNoShowFrom } from "@/lib/rides/no-show";
import { getRideWaiting } from "@/lib/rides/waiting";
import { rideNavigation } from "@/lib/rides/navigation";
import { getCompliance } from "@/lib/drivers/compliance";
import { advanceDrivingAction } from "../courses/[id]/progress-actions";
import { KeepAwake } from "../courses/[id]/pancarte/keep-awake";
import { FEEDBACK } from "../courses/[id]/progress";
import { Waiting } from "../courses/[id]/waiting";
import { PositionShare } from "./position-share";

export const metadata: Metadata = { title: "Conduite" };
const secondary = "flex min-h-14 items-center justify-center rounded-2xl border border-line bg-raised px-3 text-center font-semibold";
const STEPS = ["accepted", "en_route", "arrived", "on_board"];

function Empty({ href, text, label }: { href: string; text: string; label: string }) {
  return <div className="my-auto grid gap-4 text-center"><h1 className="font-display text-2xl font-bold">{text}</h1><Link href={href} className={secondary}>{label}</Link></div>;
}

async function Drive({ searchParams }: { searchParams: Promise<{ suivi?: string }> }) {
  await connection();
  const driverId = await driverIdOrRedirect();
  const { suivi } = await searchParams;
  const next = (await getDashboard(driverId, new Date(), hasFullApp(process.env))).nextRide;
  if (!next) return <Empty href="/espace" text="Aucune course à conduire" label="Retour à l'accueil" />;
  const b = await getBooking(driverId, next.id);
  const screen = b?.assignedToMe ? drivingScreen(b.status) : null;
  if (!b || !screen) return <Empty href={`/espace/courses/${next.id}`} text="Cette course n'est pas encore prête à conduire" label="Ouvrir la course" />;
  const payment = (await pilotPaymentStates(driverId, [b.reference]))[b.reference];
  const blocked = b.status === "accepted" && !!payment && paymentBlocksDeparture(payment);
  const gps = blocked ? null : rideNavigation(b);
  const phone = b.passengerPhone?.replace(/[^+\d]/g, "");
  const index = STEPS.indexOf(b.status);
  const waiting = ["arrived", "on_board"].includes(b.status) ? await getRideWaiting(driverId, b.id) : null;
  const incomplete = (await getCompliance(driverId).catch(() => null))?.missing.length ?? 0;
  const delay = screen.toDropoff ? null : (await getNoShowFrom(driverId, b.id, b.pickupAt)).delayUntil;

  return (
    <>
      <KeepAwake />
      {suivi && FEEDBACK[suivi] && <p role="alert" className="rounded-2xl bg-accent-soft p-4 font-semibold">{FEEDBACK[suivi]}</p>}
      <div>
        <p className="font-semibold text-muted">{dayLabel(b.pickupAt)} à {timeLabel(b.pickupAt)} · {b.reference}</p>
        <h1 className="mt-1 font-display text-3xl font-bold leading-tight">{screen.title}</h1>
        {index >= 0 && <p className="mt-2 text-sm text-muted">Étape {index + 1} sur {STEPS.length}</p>}
        <div aria-hidden="true" className="mt-4 grid grid-cols-4 gap-1.5">{STEPS.map((s, i) => <span key={s} className={`h-2 rounded-full ${i <= index ? "bg-brand" : "bg-line"}`} />)}</div>
      </div>
      {delay && <p role="status" className="rounded-2xl bg-accent-soft p-4 font-semibold">Client en retard : arrivée annoncée à {timeLabel(delay)}{dayLabel(delay) !== dayLabel(b.pickupAt) && ` (${dayLabel(delay)})`}.</p>}
      <section className="grid gap-1 rounded-3xl border border-line bg-raised p-5">
        <p className="text-sm font-semibold text-muted">{screen.toDropoff ? "Destination" : "Prise en charge"}</p>
        <p className="break-words font-display text-2xl font-bold leading-snug">{screen.toDropoff ? b.dropoffAddress : b.pickupAddress}</p>
        <p className="mt-2 break-words text-muted">{b.passengerName ?? "Passager"} · {b.passengers} passager{b.passengers > 1 ? "s" : ""} · {b.luggage} bagage{b.luggage > 1 ? "s" : ""}</p>
      </section>
      <div className={`grid gap-2 ${gps && phone ? "grid-cols-2" : ""}`}>
        {gps && <a href={gps.href} target="_blank" rel="noopener noreferrer" className={secondary}>Ouvrir le GPS</a>}
        {phone && <a href={`tel:${phone}`} className={secondary}>Appeler le client</a>}
      </div>
      <Link href={`/espace/courses/${b.id}/bon`} className={secondary}>{incomplete > 0 ? "Bon de commande incomplet" : "Bon de commande"}</Link>
      {waiting && <Waiting bookingId={b.id} status={b.status} waiting={waiting} assignedToMe prepaid={payment === "paid"} from="conduite" />}
      {b.status !== "accepted" && <PositionShare bookingId={b.id} />}
      <div className="mt-auto grid gap-2 pt-2">
        {blocked && payment ? <p role="status" className="rounded-2xl bg-accent-soft p-4 font-semibold">{paymentLabel(payment)} · Ne démarre pas la course tant que le règlement de test n&apos;est pas validé.</p> : (
          <form action={advanceDrivingAction}>
            <input type="hidden" name="bookingId" value={b.id} />
            <input type="hidden" name="step" value={screen.step} />
            {screen.slide ? <SlideToConfirm label="Glisse pour terminer" pendingLabel="Clôture…" plainLabel="Terminer sans glisser" /> : <StepButton label={screen.action} />}
          </form>
        )}
        <Link href={`/espace/courses/${b.id}`} className="flex min-h-11 items-center justify-center text-sm font-semibold text-muted underline">
          {b.status === "arrived" ? "Client absent ? Ouvrir la fiche" : "Voir la fiche complète"}
        </Link>
      </div>
    </>
  );
}

export default function DrivingPage(props: { searchParams: Promise<{ suivi?: string }> }) {
  return (
    <main className="fixed inset-0 z-50 overflow-y-auto bg-surface text-ink">
      <div className="mx-auto flex min-h-full w-full max-w-xl flex-col gap-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2">
          <Link href="/espace" className="flex min-h-11 items-center gap-2 font-semibold"><RelaisMark /> Quitter la conduite</Link>
          <ThemeToggle />
        </div>
        <Suspense fallback={<RelaisLoader label="Chargement de ta course…" />}><Drive {...props} /></Suspense>
      </div>
    </main>
  );
}
