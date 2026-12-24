import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContactActions } from "@/components/contact-actions";
import { isDriverPilot } from "@/lib/pilot-config";
import { dayLabel, timeLabel } from "@/lib/booking-labels";
import { TRACKING_STEPS, trackingStage } from "@/lib/passenger-journey";
import { RefreshTracking } from "./refresh-tracking";
import { paymentBlocksDeparture } from "@/lib/payments/required-payment";
import { clientStatusText, getTracking } from "@/lib/tracking";
import { getLiveTrip, trackingVehiclePhoto } from "@/lib/live-ride";
import { photoUrl } from "@/lib/vehicles/photos";
import { LiveTripPanel } from "./live-trip";
import { CancelForm } from "./cancel-form";
import { ReviewForm } from "./review-form";

export const metadata: Metadata = { title: "Suivi de votre course", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

const LIVE = new Set(["en_route", "arrived", "on_board"]);

export default async function TrackingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTracking(token);
  if (!t) notFound();
  const pending=t.networkState==="pending";
  const waiting=["confirmed","accepted"].includes(t.status)&&t.payment!==undefined&&paymentBlocksDeparture(t.payment);
  const text = clientStatusText(t.status,pending,t.payment);
  const { step, refresh } = trackingStage(pending||waiting?"draft":t.status);
  const shared = t.driverCompany !== t.ownerCompany;
  const showDriver = step !== null && step > 0 && step < TRACKING_STEPS.length - 1;
  // Carte et photo sont des plus : en panne ou sans migration 0080, le suivi par étapes reste complet.
  const mapped = step !== null && step > 0 && step < TRACKING_STEPS.length - 1;
  const [live, photo] = await Promise.all([
    mapped ? getLiveTrip(token).catch(() => null) : null,
    showDriver ? trackingVehiclePhoto(token).then(photoUrl).catch(() => null) : null,
  ]);
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-12 pt-6 sm:gap-5 sm:pt-10">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-brand">Votre suivi</p>
          <p className="mt-1 break-words text-sm text-muted">Référence {t.reference} · {t.ownerCompany}</p>
        </div>
        {refresh && <RefreshTracking />}
      </header>
      <section aria-live="polite" className={`relais-reveal overflow-hidden rounded-[1.75rem] p-5 sm:p-8 ${step === null ? "border border-line bg-raised" : "bg-deep text-sand"}`}>
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            {step !== null && <p className="mb-2 text-xs font-bold uppercase tracking-widest text-mint">Étape {step + 1} sur {TRACKING_STEPS.length}</p>}
            <h1 className="font-display text-[clamp(1.65rem,5vw,2.4rem)] font-bold leading-tight">{text.title}</h1>
            {text.detail && <p className={`mt-3 text-sm leading-relaxed sm:text-base ${step === null ? "text-muted" : "text-mist"}`}>{text.detail}</p>}
          </div>
          {step !== null && <svg aria-hidden="true" viewBox="0 0 64 64" className="size-16 shrink-0 rounded-2xl bg-white/10 p-2 sm:size-20" fill="none">
            <path d="M12 16h20c12 0 18 8 18 16S44 48 32 48H18" stroke="#71958a" strokeWidth="9" strokeLinecap="round"/>
            <path className="relais-route-draw" pathLength="1" d="M12 16h20c12 0 18 8 18 16S44 48 32 48H18" stroke="#c0ebd2" strokeWidth="3" strokeLinecap="round"/>
            <circle cx="12" cy="16" r="5" fill="#c0ebd2"/><circle cx="18" cy="48" r="7" stroke="#f3efe0" strokeWidth="2"/>
          </svg>}
        </div>
        {step !== null && <ol aria-label="Progression de votre course" className="mt-6 grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-6">
          {TRACKING_STEPS.map((label, index) => (
            <li key={label} aria-current={index === step ? "step" : undefined} className="min-w-0">
              <span aria-hidden="true" className={`mb-2 block h-1.5 rounded-full ${index <= step ? "bg-mint" : "bg-white/20"}`}/>
              <span className={`block break-words text-xs leading-snug ${index === step ? "font-bold text-white" : "text-mist"}`}>
                {index < step && <span aria-hidden="true">✓ </span>}{label}
                {index < step && <span className="sr-only"> : étape passée</span>}
              </span>
            </li>
          ))}
        </ol>}
      </section>

      {live && <LiveTripPanel token={token} initial={live} />}

      <section className="relais-reveal relais-reveal-next overflow-hidden rounded-[1.5rem] border border-hairline bg-raised p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Votre trajet</h2>
            <p className="mt-1 font-display text-xl font-bold first-letter:uppercase">{dayLabel(t.pickupAt)} à {timeLabel(t.pickupAt)}</p>
          </div>
          {t.totalCents !== null && <div className="rounded-xl bg-brand-soft px-3 py-2 text-brand">
            <p className="text-xs font-semibold">{step === 0 || step === null ? "Montant de la demande" : "Prix"}</p>
            <p className="mt-0.5 text-lg font-bold">{formatEuros(t.totalCents)} <span className="text-xs">TTC</span></p>
          </div>}
        </div>
        <ol className="relative mt-5 grid gap-5 before:absolute before:bottom-4 before:left-[9px] before:top-4 before:w-px before:bg-line before:content-['']">
          <li className="relative flex items-start gap-3"><span aria-hidden="true" className="mt-1 grid size-5 shrink-0 place-items-center rounded-full border-2 border-brand bg-raised"><span className="size-2 rounded-full bg-brand"/></span><span className="min-w-0"><span className="block text-xs font-semibold text-muted">Départ</span><strong className="mt-0.5 block break-words">{t.pickupAddress}</strong></span></li>
          <li className="relative flex items-start gap-3"><span aria-hidden="true" className="mt-1 grid size-5 shrink-0 place-items-center rounded-md bg-brand text-brand-ink"><span className="size-2 bg-raised"/></span><span className="min-w-0"><span className="block text-xs font-semibold text-muted">Arrivée</span><strong className="mt-0.5 block break-words">{t.dropoffAddress}</strong></span></li>
        </ol>
      </section>

      {showDriver && (
        <section className="flex flex-col gap-3 rounded-[1.5rem] border border-hairline bg-raised p-5 sm:p-6">
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Votre chauffeur</h2>
          <p>
            <strong className="font-display text-xl">{t.driverCompany}</strong>
            {shared && <span className="text-sm text-muted"> · partenaire de {t.ownerCompany}</span>}
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element -- lien signé, de courte durée */}
          {photo && <img src={photo} alt={t.vehicleLabel ? `Véhicule : ${t.vehicleLabel}` : "Véhicule de votre chauffeur"} className="aspect-video w-full rounded-2xl object-cover" />}
          {t.vehicleLabel && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sunken p-3 text-sm"><span>{t.vehicleLabel}</span>{t.plate && <strong className="rounded-lg border border-line bg-raised px-2 py-1 font-mono">{t.plate}</strong>}</div>}
          {t.driverPhone && isDriverPilot(process.env) ? <ContactActions title="Contacter votre chauffeur" phone={t.driverPhone} email={null} message={`Bonjour, je vous contacte au sujet de ma course ${t.reference}.`} /> : t.driverPhone && (
            <a href={`tel:${t.driverPhone}`} className={`flex min-h-12 items-center justify-center rounded-xl px-4 font-bold ${LIVE.has(t.status) ? "bg-brand text-brand-ink" : "border border-line text-brand"}`}>
              Appeler le chauffeur
            </a>
          )}
        </section>
      )}

      {t.payment==="paid"&&<p className="rounded-xl bg-brand-soft p-3 font-semibold text-brand">Règlement de test validé · aucun débit réel</p>}
      {waiting&&<Link href="/passager/courses" className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">Accéder à mes réservations</Link>}
      {t.canCancel && <CancelForm token={token} />}
      {t.canReview && <ReviewForm token={token} driver={t.driverCompany} />}
      {t.reviewed && <p className="rounded-2xl bg-brand-soft p-4 font-semibold">Merci pour votre avis.</p>}
      <p className="text-xs text-muted">{refresh ? "Gardez ce lien. La page actualise le statut quand elle reste ouverte et visible." : "Gardez ce lien pour retrouver votre demande."}</p>
    </main>
  );
}
