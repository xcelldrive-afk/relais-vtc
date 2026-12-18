import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dayLabel, timeLabel } from "@/lib/booking-labels";
import { clientStatusText, getTracking } from "@/lib/tracking";
import { CancelForm } from "./cancel-form";
import { ReviewForm } from "./review-form";

export const metadata: Metadata = { title: "Suivi de votre course", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const LIVE = new Set(["en_route", "arrived", "on_board"]);

export default async function TrackingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTracking(token);
  if (!t) notFound();
  const text = clientStatusText(t.status);
  const shared = t.driverCompany !== t.ownerCompany;
  const showDriver = !["cancelled", "completed", "no_show"].includes(t.status);
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-10">
      <p className="text-sm text-muted">Course {t.reference} · {t.ownerCompany}</p>
      <section aria-live="polite" className={`rounded-2xl p-4 ${t.status === "cancelled" ? "bg-accent-soft" : "bg-brand-soft"}`}>
        <h1 className="font-display text-2xl font-bold">{text.title}</h1>
        {text.detail && <p className="mt-1">{text.detail}</p>}
      </section>

      <section className="flex flex-col gap-1 rounded-2xl bg-raised p-4">
        <p className="font-semibold">{dayLabel(t.pickupAt)} à {timeLabel(t.pickupAt)}</p>
        <p><span className="text-muted">Départ : </span>{t.pickupAddress}</p>
        <p><span className="text-muted">Arrivée : </span>{t.dropoffAddress}</p>
        {t.totalCents !== null && <p className="mt-1"><span className="text-muted">Prix : </span><strong>{formatEuros(t.totalCents)}</strong> TTC</p>}
      </section>

      {showDriver && (
        <section className="flex flex-col gap-2 rounded-2xl bg-raised p-4">
          <h2 className="font-display text-lg font-bold">Votre chauffeur</h2>
          <p>
            {t.driverCompany}
            {shared && <span className="text-sm text-muted"> · partenaire de {t.ownerCompany}</span>}
          </p>
          {t.vehicleLabel && <p className="text-sm">{t.vehicleLabel}{t.plate ? <> · <strong>{t.plate}</strong></> : null}</p>}
          {t.driverPhone && (
            <a href={`tel:${t.driverPhone}`} className={`flex min-h-12 items-center justify-center rounded-xl px-4 font-bold ${LIVE.has(t.status) ? "bg-brand text-brand-ink" : "border border-line text-brand"}`}>
              Appeler le chauffeur
            </a>
          )}
        </section>
      )}

      {t.canCancel && <CancelForm token={token} />}
      {t.canReview && <ReviewForm token={token} driver={t.driverCompany} />}
      {t.reviewed && <p className="rounded-2xl bg-brand-soft p-4 font-semibold">Merci pour votre avis.</p>}
      <p className="text-xs text-muted">Gardez ce lien : il vous permet de suivre la course jusqu&apos;à son arrivée. Rechargez la page pour voir l&apos;état à jour.</p>
    </main>
  );
}
