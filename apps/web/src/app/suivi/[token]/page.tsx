import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactActions } from "@/components/contact-actions";
import { isDriverPilot } from "@/lib/pilot-config";
import { dayLabel, timeLabel } from "@/lib/booking-labels";
import { TRACKING_STEPS, trackingStage } from "@/lib/passenger-journey";
import { RefreshTracking } from "./refresh-tracking";
import { clientStatusText, getTracking } from "@/lib/tracking";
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
  const text = clientStatusText(t.status,pending);
  const { step, refresh } = trackingStage(pending?"draft":t.status);
  const shared = t.driverCompany !== t.ownerCompany;
  const showDriver = step !== null && step > 0 && step < TRACKING_STEPS.length - 1;
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">Référence {t.reference} · {t.ownerCompany}</p>
        {refresh && <RefreshTracking />}
      </div>
      <section aria-live="polite" className={`rounded-2xl p-4 ${t.status === "cancelled" ? "bg-accent-soft" : "bg-brand-soft"}`}>
        <h1 className="font-display text-2xl font-bold">{text.title}</h1>
        {text.detail && <p className="mt-1">{text.detail}</p>}
      </section>

      {step !== null && (
        <ol aria-label="Progression de votre course" className="grid grid-cols-3 gap-2 rounded-2xl border border-hairline bg-raised p-3 sm:grid-cols-6">
          {TRACKING_STEPS.map((label, index) => (
            <li key={label} aria-current={index === step ? "step" : undefined}
              className={`flex min-w-0 flex-col gap-1 rounded-xl p-2 text-xs ${index === step ? "bg-brand-soft font-bold text-brand" : "text-muted"}`}>
              <span aria-hidden className={`grid size-5 place-items-center rounded-full ${index <= step ? "bg-brand text-brand-ink" : "bg-sunken"}`}>{index < step ? "✓" : index + 1}</span>
              <span>{label}</span>
              {index < step && <span className="sr-only"> : étape passée</span>}
            </li>
          ))}
        </ol>
      )}
      <section className="flex flex-col gap-1 rounded-2xl bg-raised p-4">
        <p className="font-semibold">{dayLabel(t.pickupAt)} à {timeLabel(t.pickupAt)}</p>
        <p><span className="text-muted">Départ : </span>{t.pickupAddress}</p>
        <p><span className="text-muted">Arrivée : </span>{t.dropoffAddress}</p>
        {t.totalCents !== null && <p className="mt-1"><span className="text-muted">{step === 0 ? "Montant de la demande : " : "Prix : "}</span><strong>{formatEuros(t.totalCents)}</strong> TTC</p>}
      </section>

      {showDriver && (
        <section className="flex flex-col gap-2 rounded-2xl bg-raised p-4">
          <h2 className="font-display text-lg font-bold">Votre chauffeur</h2>
          <p>
            {t.driverCompany}
            {shared && <span className="text-sm text-muted"> · partenaire de {t.ownerCompany}</span>}
          </p>
          {t.vehicleLabel && <p className="text-sm">{t.vehicleLabel}{t.plate ? <> · <strong>{t.plate}</strong></> : null}</p>}
          {t.driverPhone && isDriverPilot(process.env) ? <ContactActions title="Contacter votre chauffeur" phone={t.driverPhone} email={null} message={`Bonjour, je vous contacte au sujet de ma course ${t.reference}.`} /> : t.driverPhone && (
            <a href={`tel:${t.driverPhone}`} className={`flex min-h-12 items-center justify-center rounded-xl px-4 font-bold ${LIVE.has(t.status) ? "bg-brand text-brand-ink" : "border border-line text-brand"}`}>
              Appeler le chauffeur
            </a>
          )}
        </section>
      )}

      {t.canCancel && <CancelForm token={token} />}
      {t.canReview && <ReviewForm token={token} driver={t.driverCompany} />}
      {t.reviewed && <p className="rounded-2xl bg-brand-soft p-4 font-semibold">Merci pour votre avis.</p>}
      <p className="text-xs text-muted">{refresh ? "Gardez ce lien. La page actualise le statut quand elle reste ouverte et visible." : "Gardez ce lien pour retrouver votre demande."}</p>
    </main>
  );
}
