import { btn, RouteLine } from "@/components/ui";
import { formatEuros, formatParis, noShowDueCents, toParisLocal, waitLabel } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContactActions } from "@/components/contact-actions";
import { hasFullApp } from "@/lib/pilot-config";
import { dayLabel, timeLabel } from "@/lib/booking-labels";
import { TRACKING_STEPS, trackingStage } from "@/lib/passenger-journey";
import { RefreshTracking } from "./refresh-tracking";
import { paymentBlocksDeparture } from "@/lib/payments/required-payment";
import { clientStatusText, getTracking, trackingUrl } from "@/lib/tracking";
import { getLiveTrip, trackingVehiclePhoto } from "@/lib/live-ride";
import { photoUrl } from "@/lib/vehicles/photos";
import { LiveTripPanel } from "./live-trip";
import { getPublicNoShowBp, getPublicNoShowWait } from "@/lib/rides/no-show";
import { getPublicWaiting, waitingRule } from "@/lib/rides/waiting";
import { getPublicDelay } from "@/lib/rides/delay";
import { DelayForm } from "./delay-form";
import { CancelForm } from "./cancel-form";
import { scheduleFollowups } from "@/lib/alerts";
import { getRequestState } from "@/lib/unanswered";
import { Unanswered } from "./unanswered";
import { getPublicOrder } from "@/lib/orders/orders";
import { OrderTracking } from "./order";
import { invoicesReady } from "@/lib/documents/ride-invoice";
import { getClientBilling } from "@/lib/documents/client-billing";
import { getPublicOrderForm } from "@/lib/documents/order-form";
import { BillingDetails } from "./billing-form";
import { ReviewForm } from "./review-form";
import { getClientIssue } from "@/lib/rides/issues";
import { ClientIssuePanel } from "./issue";
import { getClientEvent, getRebook, googleEventUrl } from "@/lib/rides/client-extras";
import { siteOrigin } from "@/lib/site-origin";
import { OtherLegLink } from "@/components/other-leg";
import { getGroupVehicles, getOtherLeg } from "@/lib/round-trip";
import { GroupVehicles } from "@/components/group-vehicles";

export const metadata: Metadata = { title: "Suivi de votre course", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

const LIVE = new Set(["en_route", "arrived", "on_board"]);

const DELAYABLE = new Set(["confirmed", "accepted", "en_route", "arrived"]);

export default async function TrackingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTracking(token);
  if (!t) {
    const order = await getPublicOrder(token);
    if (!order) notFound();
    if (order.status === "searching") scheduleFollowups();
    return <OrderTracking token={token} order={order} other={await getOtherLeg(token)} />;
  }
  const pending=t.networkState==="pending";
  const waiting=["confirmed","accepted"].includes(t.status)&&t.payment!==undefined&&paymentBlocksDeparture(t.payment);
  const { step, refresh } = trackingStage(pending||waiting?"draft":t.status);
  const shared = t.driverCompany !== t.ownerCompany;
  const showDriver = step !== null && step > 0 && step < TRACKING_STEPS.length - 1;
  // Carte et photo sont des plus : en panne ou sans migration 0080, le suivi par étapes reste complet.
  const mapped = step !== null && step > 0 && step < TRACKING_STEPS.length - 1;
  const settled = ["confirmed", "accepted"].includes(t.status) && !pending && !waiting;
  const [live, photo, noShowBp, waitMin, delay, wait, issue, event, rebook, other, party] = await Promise.all([
    mapped ? getLiveTrip(token).catch(() => null) : null,
    showDriver ? trackingVehiclePhoto(token).then(photoUrl).catch(() => null) : null,
    ["cancelled", "completed"].includes(t.status) ? null : getPublicNoShowBp(token).catch(() => null),
    getPublicNoShowWait(token).catch(() => 0),
    DELAYABLE.has(t.status) ? getPublicDelay(token).catch(() => null) : null,
    ["cancelled", "no_show"].includes(t.status) ? null : getPublicWaiting(token).catch(() => null),
    getClientIssue(token).catch(() => null),
    settled ? getClientEvent(token).catch(() => null) : null,
    settled || t.status === "completed" ? getRebook(token, false).catch(() => null) : null,
    getOtherLeg(token),
    getGroupVehicles(token),
  ]);
  const request = ["draft", "confirmed", "cancelled"].includes(t.status) ? await getRequestState(token).catch(() => null) : null;
  if (request?.waiting) scheduleFollowups();
  const relay = request?.relay === true;
  const text = relay
    ? { title: "Nous cherchons votre chauffeur", detail: `${t.ownerCompany} ne peut plus faire cette course et l’a proposée à ses collègues. Votre réservation et votre prix ne changent pas.` }
    : clientStatusText(t.status, pending, t.payment);
  const invoice = ["completed", "no_show"].includes(t.status) && (await invoicesReady([token])).has(token);
  const [billing, orderForm] = settled || LIVE.has(t.status) ? await Promise.all([getClientBilling(token).catch(() => null), getPublicOrderForm(token).then((f) => !!f).catch(() => false)]) : [null, false];
  const google = event && googleEventUrl(event, trackingUrl(await siteOrigin(), token));
  const late = !!request?.waiting && request.answerBy <= new Date();
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-12 pt-6 sm:gap-5 sm:pt-10">
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words text-sm text-muted">Dossier {t.reference}, {t.ownerCompany}</p>
        </div>
        {refresh && <RefreshTracking />}
      </header>
      <section aria-live="polite" className={`relais-reveal overflow-hidden rounded-2xl p-5 sm:p-8 ${step === null ? "border border-line bg-raised" : "bg-deep text-sand"}`}>
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            {step !== null && <p className="mb-2 text-sm text-mint">Étape {step + 1} sur {TRACKING_STEPS.length}</p>}
            <h1 className="font-display text-[clamp(1.65rem,5vw,2.4rem)] leading-tight">{text.title}</h1>
            {text.detail && <p className={`mt-3 text-sm leading-relaxed sm:text-base ${step === null ? "text-muted" : "text-mist"}`}>{text.detail}</p>}
          </div>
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

      {request?.replacedToken && <section className="grid gap-3 rounded-2xl border border-line bg-raised p-5 sm:p-6"><p>Vous avez choisi un autre chauffeur pour ce trajet.</p><Link href={`/suivi/${request.replacedToken}`} prefetch={false} className={btn.primary}>Suivre ma nouvelle demande</Link></section>}
      {request?.waiting && !late && <p className="rounded-xl bg-brand-soft p-3 text-sm">{relay ? "Sans chauffeur trouvé avant" : "Sans réponse avant"} {timeLabel(request.answerBy)}, {request.switchableLater ? "vous pourrez choisir un autre chauffeur ici" : "vous pourrez l’appeler ici"}.</p>}
      {late && <Unanswered token={token} company={t.ownerCompany} phone={t.driverPhone} switchable={request!.switchable} relay={relay} />}

      {live && <LiveTripPanel token={token} initial={live} />}

      <section aria-label="Votre trajet" className="grid gap-5 rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <p className="flex flex-wrap items-baseline gap-x-3"><span className="font-display text-4xl font-medium tabular-nums">{timeLabel(t.pickupAt)}</span><span className="text-muted first-letter:uppercase">{dayLabel(t.pickupAt)}</span></p>
        <RouteLine from={t.pickupAddress} to={t.dropoffAddress} />
        {t.totalCents !== null && <p className="flex items-baseline justify-between gap-4 border-t border-hairline pt-4"><span className="text-muted">{step === 0 || step === null ? "Montant de la demande" : "Prix"}, TTC</span><span className="font-display text-2xl font-medium tabular-nums">{formatEuros(t.totalCents)}</span></p>}
        {t.totalCents !== null && !!wait?.billedCents && <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-xl bg-sunken p-3 text-sm tabular-nums"><dt>Attente</dt><dd className="text-right">{formatEuros(wait.billedCents)}</dd><dt className="font-semibold">Total, TTC</dt><dd className="text-right font-semibold">{formatEuros(t.totalCents + wait.billedCents)}</dd>{t.payment === "paid" && <><dt>Déjà réglé en ligne (test)</dt><dd className="text-right">{formatEuros(t.totalCents)}</dd><dt className="font-semibold">Reste à régler au chauffeur</dt><dd className="text-right font-semibold">{formatEuros(wait.billedCents)}</dd></>}</dl>}
        {wait && !wait.billedCents && !["on_board", "completed"].includes(t.status) && <p className="text-sm text-muted">Attente du chauffeur {delay?.until ? "après l’arrivée annoncée" : "après l’heure prévue"} : {waitingRule(wait)}. Votre chauffeur peut choisir de l’offrir.</p>}
        {delay?.until && <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">Retard annoncé : arrivée le <strong>{formatParis(delay.until)}</strong>. Votre chauffeur est prévenu.</p>}
        {noShowBp !== null && t.totalCents !== null && <p className="text-sm text-muted">{t.status === "no_show" ? "Vous n’étiez pas au rendez-vous :" : <>{waitMin > 0 && <>Le chauffeur vous attend {waitLabel(waitMin)} après {delay?.until ? "l’arrivée annoncée" : "l’heure prévue"}. </>}En cas d’absence,</>} {noShowBp / 100} % du prix reste dû, soit {formatEuros(noShowDueCents(t.totalCents, noShowBp))}.</p>}
      </section>

      {other && <OtherLegLink leg={other} />}
      {party.length > 0 && <GroupVehicles vehicles={party} />}

      {showDriver && (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-5 sm:p-6">
          <h2 className="text-lg">{relay ? "Votre contact" : "Votre chauffeur"}</h2>
          <p>
            <strong className="font-medium">{t.driverCompany}</strong>
            {shared && <span className="text-sm text-muted">, partenaire de {t.ownerCompany}</span>}
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element -- lien signé, de courte durée */}
          {photo && <img src={photo} alt={t.vehicleLabel ? `Véhicule : ${t.vehicleLabel}` : "Véhicule de votre chauffeur"} className="aspect-video w-full rounded-2xl object-cover" />}
          {t.vehicleLabel && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sunken p-3 text-sm"><span>{t.vehicleLabel}</span>{t.plate && <strong className="rounded-lg border border-line bg-raised px-2.5 py-1 font-medium tabular-nums tracking-wide">{t.plate}</strong>}</div>}
          {t.driverPhone && hasFullApp(process.env) ? <ContactActions title="Contacter votre chauffeur" phone={t.driverPhone} email={null} message={`Bonjour, je vous contacte au sujet de ma course ${t.reference}.`} /> : t.driverPhone && (
            <a href={`tel:${t.driverPhone}`} className={`flex min-h-12 items-center justify-center rounded-xl px-4 font-bold ${LIVE.has(t.status) ? "bg-brand text-brand-ink" : "border border-line text-brand"}`}>
              Appeler le chauffeur
            </a>
          )}
        </section>
      )}

      {event && google && <section aria-labelledby="agenda" className="grid gap-3 rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <h2 id="agenda" className="text-lg">Ajouter à mon agenda</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <a href={`/suivi/${token}/agenda`} className={btn.secondary}>iPhone, Outlook</a>
          <a href={google} target="_blank" rel="noopener noreferrer" className={btn.secondary}>Google Agenda</a>
        </div>
        <p className="text-sm text-muted">Si l’heure change, seul ce suivi est mis à jour : ajoutez la course à nouveau.</p>
      </section>}

      {(billing || orderForm) && <section aria-labelledby="papiers" className="grid gap-3 rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <h2 id="papiers" className="text-lg">Vos documents</h2>
        {orderForm && <a href={`/suivi/${token}/bon`} className={btn.secondary}>Bon de commande (PDF)</a>}
        {orderForm && !invoice && <p className="text-sm text-muted">Votre facture sera ici dès la fin de la course.</p>}
        {billing && <BillingDetails token={token} value={billing} />}
      </section>}

      {invoice && <section aria-labelledby="facture" className="grid gap-3 rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <h2 id="facture" className="text-lg">Votre facture</h2>
        <a href={`/suivi/${token}/facture`} className={btn.primary}>Télécharger la facture (PDF)</a>
        <p className="text-sm text-muted">Établie par {t.ownerCompany}.</p>
      </section>}
      {rebook && ((!other && party.length === 0) || t.status === "completed") && <section aria-labelledby="encore" className="grid gap-3 rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <h2 id="encore" className="text-lg">{t.status === "completed" ? "Un autre trajet ?" : "Besoin du retour ?"}</h2>
        <div className={`grid gap-2 ${t.status === "completed" ? "sm:grid-cols-2" : ""}`}>
          {t.status === "completed" && <Link href={`/suivi/${token}/reserver`} prefetch={false} className={btn.primary}>Réserver à nouveau</Link>}
          {!other && party.length === 0 && <Link href={`/suivi/${token}/reserver?sens=retour`} prefetch={false} className={btn.secondary}>Réserver le retour</Link>}
        </div>
        <p className="text-sm text-muted">Avec {t.ownerCompany}. Vos adresses sont reprises.</p>
      </section>}
      {t.payment==="paid"&&<p className="rounded-xl bg-brand-soft p-3 font-semibold text-brand">Règlement de test validé · aucun débit réel</p>}
      {waiting&&<Link href="/passager/courses" className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">Accéder à mes réservations</Link>}
      {delay?.available && <DelayForm token={token} suggested={toParisLocal(new Date((delay.until ?? t.pickupAt).getTime() + (delay.until ? 0 : 3600_000)))} />}
      {t.canCancel && <CancelForm token={token} />}
      {t.canReview && <ReviewForm token={token} driver={t.driverCompany} />}
      {issue && <ClientIssuePanel token={token} issue={issue} rideStatus={t.status} />}
      {t.reviewed && <p className="rounded-2xl bg-brand-soft p-4 font-semibold">Merci pour votre avis.</p>}
      <p className="text-xs text-muted">{refresh ? "Gardez ce lien. La page actualise le statut quand elle reste ouverte et visible." : "Gardez ce lien pour retrouver votre demande."}</p>
    </main>
  );
}
