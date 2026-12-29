import { formatEuros } from "@relais/shared";
import { ContactActions } from "@/components/contact-actions";
import { RouteLine } from "@/components/ui";
import { dayLabel, timeLabel } from "@/lib/booking-labels";
import { OtherLegLink } from "@/components/other-leg";
import type { PublicOrder } from "@/lib/orders/orders";
import type { OtherLeg } from "@/lib/round-trip";
import { CancelOrderForm } from "./order-cancel";
import { RefreshTracking } from "./refresh-tracking";

const TEXT: Record<PublicOrder["status"], { title: string; detail: string }> = {
  searching: { title: "Course confirmée", detail: "Nous vous attribuons un chauffeur. Son nom, son téléphone et sa voiture s’afficheront ici." },
  external: { title: "Votre chauffeur est désigné", detail: "Il sera là à l’heure prévue. Vous pouvez l’appeler si besoin." },
  done: { title: "Course terminée", detail: "Merci d’avoir voyagé avec nous." },
  cancelled: { title: "Course annulée", detail: "Cette course n’aura pas lieu. Vous n’avez rien à payer." },
};

/** Course confirmée par Relais VTC, avant qu'un chauffeur du réseau la prenne. Ensuite, le même lien ouvre le suivi complet. */
export function OrderTracking({ token, order: o, other = null }: { token: string; order: PublicOrder; other?: OtherLeg | null }) {
  const text = TEXT[o.status], open = o.status === "searching" || o.status === "external";
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-12 pt-6 sm:gap-5 sm:pt-10">
      <header className="flex items-center justify-between gap-2"><p className="text-sm text-muted">Dossier {o.reference}, Relais VTC</p>{open && <RefreshTracking />}</header>
      <section aria-live="polite" className={`relais-reveal rounded-2xl p-5 sm:p-8 ${open ? "bg-deep text-sand" : "border border-line bg-raised"}`}>
        <h1 className="font-display text-[clamp(1.65rem,5vw,2.4rem)] leading-tight">{text.title}</h1>
        <p className={`mt-3 leading-relaxed ${open ? "text-mist" : "text-muted"}`}>{text.detail}</p>
      </section>
      <section aria-label="Votre trajet" className="grid gap-5 rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <p className="flex flex-wrap items-baseline gap-x-3"><span className="font-display text-4xl font-medium tabular-nums">{timeLabel(o.pickupAt)}</span><span className="text-muted first-letter:uppercase">{dayLabel(o.pickupAt)}</span></p>
        <RouteLine from={o.pickupAddress} to={o.dropoffAddress} />
        <p className="flex items-baseline justify-between gap-4 border-t border-hairline pt-4"><span className="text-muted">Prix, TTC</span><span className="font-display text-2xl font-medium tabular-nums">{formatEuros(o.totalCents)}</span></p>
        {open && <p className="text-sm text-muted">Ce prix ne change plus. Vous réglez votre chauffeur.</p>}
      </section>
      {other && <OtherLegLink leg={other} />}
      {o.external && <section className="grid gap-3 rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <h2 className="text-lg">Votre chauffeur</h2>
        <p className="font-medium">{o.external.company}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sunken p-3 text-sm"><span>{o.external.vehicle}</span>{o.external.plate && <strong className="rounded-lg border border-line bg-raised px-2.5 py-1 font-medium tabular-nums tracking-wide">{o.external.plate}</strong>}</div>
        <ContactActions title="Contacter votre chauffeur" phone={o.external.phone} email={null} message={`Bonjour, je vous contacte au sujet de ma course ${o.reference}.`} />
      </section>}
      {o.canCancel && <CancelOrderForm token={token} />}
      <p className="text-xs text-muted">Gardez ce lien : c’est le même jusqu’à la fin de la course.</p>
    </main>
  );
}
