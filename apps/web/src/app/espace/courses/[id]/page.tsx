import { formatEuros, formatParis, OPTION_LABELS, platformLabel, toParisLocal, type OptionKind } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { STATUS_LABELS } from "@/lib/booking-labels";
import { isDriverPilot } from "@/lib/pilot-config";
import { withUser } from "@/lib/db";
import { getDispatchCommissionChoice } from "@/lib/dispatch/commission-choice";
import { getOwnerPublication, getNetworkQuoteReview } from "@/lib/network-publication";
import { NetworkQuoteReviewStatus } from "@/components/network-quote-review";
import { NetworkQuoteReviewForm } from "@/components/network-quote-review-form";
import { NetworkPublicationForm } from "./network-publication-form";
import { getNetworkQuoteComparison } from "@/lib/network-quotes";
import { NetworkQuoteComparison } from "@/components/network-quote-comparison";
import { TransportArrivalPanel } from "@/components/transport-arrival-panel";
import { ContactActions } from "@/components/contact-actions";
import { DispatchCommissionChoice } from "./commission-choice";
import { getBooking } from "@/lib/bookings/list";
import { getTemplates } from "@/lib/drivers/messages";
import { getProfile } from "@/lib/drivers/profile";
import { reviewLink } from "@/lib/reviews";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getBookingQuote } from "@/lib/quotes/quotes";
import { quoteSenderStatus } from "@/lib/quotes/pilot-followup";
import { rideNavigation } from "@/lib/rides/navigation";
import { paymentBlocksDeparture,paymentLabel } from "@/lib/payments/required-payment";
import { pilotPaymentStates } from "@/lib/payments/required-payment-server";
import { getRideClosing } from "@/lib/rides/progress";
import { listPartnerChoices } from "@/lib/partners";
import { getTakerReliability, reliabilityLabel } from "@/lib/sharing/reliability";
import { getShareState } from "@/lib/sharing/shares";
import { offeredShareTiming,shareWindowStatus } from "@/lib/sharing/pilot-owner-followup";
import { siteOrigin } from "@/lib/site-origin";
import { trackingUrl } from "@/lib/tracking";
import { Notify } from "./notify";
import { BookingPartner } from "./partner";
import { FEEDBACK, RideProgress } from "./progress";
import { QuoteSender } from "./quote";
import { Reschedule } from "./reschedule";
import { ClientRequest } from "./request";
import { cancelShareAction } from "./partager/actions";
import { Withdraw } from "./withdraw";
import {DriverChangeRequestPanel} from "./change-request-panel";

export const metadata: Metadata = { title: "Course" };

type Search = { deja?: string; mission?: string; nouvelle?: string; partagee?: string; acceptee?: string; suivi?: string; serie?: string };

async function Detail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  await connection();
  const driverId = await driverIdOrRedirect();
  const { id } = await params;
  const { deja, mission, nouvelle, partagee, acceptee, suivi, serie } = await searchParams;
  const seriesCount = Number(serie);
  const b = await getBooking(driverId, id);
  if (!b) notFound();
  const payments=await pilotPaymentStates(driverId,[b.reference]);
  const payment=payments[b.reference];
  const awaitingPayment=!!payment&&["confirmed","accepted"].includes(b.status)&&paymentBlocksDeparture(payment);
  const navigation = awaitingPayment?null:rideNavigation(b);
  const [share, closing, templates] = await Promise.all([getShareState(driverId, id), getRideClosing(driverId, id), getTemplates(driverId)]);
  const [quote, partnerChoices] = b.isOwner ? await Promise.all([getBookingQuote(driverId, id), listPartnerChoices(driverId)]) : [null, []];
  const quoteState=quoteSenderStatus(b.pickupAt,quote,new Date());
  const openUntil = quote && (quoteState==="open"||quoteState==="soon") ? quote.expiresAt.toISOString() : null;
  const when = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
  const networkRequested = isDriverPilot(process.env) && b.channel ? await withUser(driverId, sql=>[sql`SELECT app.booking_network_requested(${id}::uuid) AS requested`]).then(([rows])=>rows[0]?.requested===true).catch(()=>false) : false;
  const [networkQuote, publication] = networkRequested && b.isOwner ? await Promise.all([getNetworkQuoteComparison(driverId,b.reference).catch(()=>null), getOwnerPublication(driverId,b.reference).catch(()=>null)]) : [null,null];
  const review = publication?.selected_id ? await getNetworkQuoteReview(driverId,b.reference,"private").catch(()=>null) : null;
  const commissionChoice = isDriverPilot(process.env) && b.isOwner && b.channel ? await getDispatchCommissionChoice(driverId,id).catch(()=>null) : null;
  const shareWindow=shareWindowStatus(b.pickupAt,new Date());
  const shareCandidate = b.isOwner && b.status === "confirmed" && b.source !== "share" && !share && !(publication?.selected_id && publication.state==="open") && !review?.consented_at && !networkQuote?.has_final_consent && networkQuote?.state!=="open";
  const canShare=shareCandidate&&shareWindow==="available";
  const offerTiming=share?.status==="offered"?offeredShareTiming(b.pickupAt,share.expiresAt,new Date()):null;
  const until = share ? new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" }).format(share.expiresAt) : "";
  const options = Object.entries(b.options) as [OptionKind, number][];
  const taker = b.isOwner && share?.status === "accepted" ? await getTakerReliability(driverId, id) : null;
  const gbpUrl = b.isOwner ? ((await getProfile(driverId))?.gbpUrl ?? null) : null;
  // Course de plateforme : pas de lien de suivi (le passager annule ou modifie sur la plateforme).
  const fromPlatform = b.source === "platform" && b.platform !== undefined;
  // Mission d'assistance : pas de lien de suivi pour l'instant (le bénéficiaire ne doit pas pouvoir l'annuler lui-même).
  const isMission = b.source === "assistance";
  const transportText=[b.notes,b.clientMessage].filter(Boolean).join(" · ");
  const flightRef=transportText.match(/\bvol\s*:?\s*([A-Z0-9]{2}\s?\d{1,4}[A-Z]?)\b/i)?.[1];
  const trainRef=transportText.match(/\btrain\s*:?\s*(\d{1,6})\b/i)?.[1];
  const clientLink = b.trackingToken && !fromPlatform && !isMission ? trackingUrl(await siteOrigin(), b.trackingToken) : null;
  return (
    <>
      {suivi && FEEDBACK[suivi] && (
        <p role="status" className={`rounded-2xl p-4 font-semibold ${["annulee", "confirmee", "refusee"].includes(suivi) ? "bg-brand-soft" : "bg-accent-soft"}`}>
          {networkRequested && suivi==="confirmee" ? "Demande réseau validée. Choisis la commission et lance la recherche d’un collègue ; aucune attribution confirmée pour le moment." : FEEDBACK[suivi]}
        </p>
      )}
      {mission && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          Mission enregistrée. Fais-la toi-même, ou partage-la au réseau avec la marge XCELL comme commission.
        </p>
      )}
      {deja && (
        <p role="status" className="rounded-2xl bg-accent-soft p-4 font-semibold">
          Cette référence était déjà enregistrée : voici la course.
        </p>
      )}
      {nouvelle && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          {b.status === "quoted"
            ? `Course enregistrée en devis : ${formatEuros(b.totalCents)}. Crée le lien et envoie-le au client.`
            : fromPlatform
              ? `Course enregistrée. Montant de la plateforme : ${formatEuros(b.totalCents)}.`
              : Number.isInteger(seriesCount) && seriesCount > 1
              ? `${seriesCount} courses enregistrées, une par semaine à partir de celle-ci. Retrouve-les dans Mes courses.`
              : `Course enregistrée. Prix figé : ${formatEuros(b.totalCents)}.`}
        </p>
      )}
      {partagee && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          Course partagée. Tu seras prévenu dans l&apos;appli quand un collègue l&apos;aura prise.
        </p>
      )}
      {acceptee && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          Course acceptée. Le passager : {b.passengerName ?? "—"}
          {b.passengerPhone ? `, ${b.passengerPhone}` : ""}.
        </p>
      )}
      {quote?.acceptedAt && (
        <p className="rounded-2xl bg-brand-soft p-4">
          Devis accepté en ligne le {when(quote.acceptedAt)}
          {quote.orderNumber && ` · bon de commande ${quote.orderNumber}`}
          {quote.reservationNumber && ` · bon de réservation ${quote.reservationNumber}`}
        </p>
      )}
      {b.isOwner && share?.status === "offered" && (
        <form action={cancelShareAction} className="flex flex-col gap-2 rounded-2xl bg-accent-soft p-4 sm:flex-row sm:items-center sm:justify-between">
          <input type="hidden" name="bookingId" value={id} />
          <input type="hidden" name="shareId" value={share.shareId} />
          <span>
            {offerTiming==="expired"||offerTiming==="past"||offerTiming==="review"?<>
              <strong className="block">{offerTiming==="expired"?"Offre expirée":offerTiming==="past"?"Départ passé":"Offre à vérifier"}</strong>
              <span className="text-sm">Échéance de l’offre : {until}. Vérifie le dossier ; retire la proposition si nécessaire avant un nouveau partage autorisé.</span>
            </>:<>{share.toCompany ? `Proposée à ${share.toCompany}` : "Proposée à tout le réseau"} jusqu&apos;au {until} · commission {share.commissionBp / 100} %{offerTiming==="soon"&&<span className="block text-xs font-semibold">Échéance proche : attribution non confirmée.</span>}</>}
          </span>
          <button type="submit" className="min-h-11 rounded-xl border border-line bg-raised px-3 text-sm font-semibold">
            Retirer la proposition
          </button>
        </form>
      )}
      {b.isOwner&&isDriverPilot(process.env)&&<Link href="/espace/propositions/partages" className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold text-brand">Suivre mes partages →</Link>}
      {b.isOwner && share?.status === "accepted" && (
        <p className="rounded-2xl bg-brand-soft p-4">
          Prise par <strong>{share.acceptedByCompany}</strong> · ta commission {share.commissionBp / 100} %
          {taker && <span className="mt-1 block text-sm">Fiabilité sur 12 mois : {reliabilityLabel(taker)}</span>}
        </p>
      )}
      {!b.isOwner && share && (
        <p className="rounded-2xl bg-brand-soft p-4">
          Course partagée par <strong>{share.fromCompany}</strong> · tu touches <strong>{formatEuros(share.netCents)}</strong>
        </p>
      )}
      {!b.isOwner && b.assignedToMe && b.status === "accepted" && b.pickupAt > new Date() && (
        <Withdraw bookingId={id} late={b.pickupAt.getTime() - Date.now() < 24 * 3600_000} />
      )}
      {isDriverPilot(process.env)&&b.isOwner&&<DriverChangeRequestPanel driver={driverId} booking={id}/>}
      <section className="flex flex-col gap-2 rounded-2xl bg-raised p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted">{b.reference}</span>
          <span className="rounded-lg bg-sunken px-2 py-1 text-sm font-semibold">{awaitingPayment&&payment?paymentLabel(payment):STATUS_LABELS[b.status] ?? b.status}</span>
        </div>
        <p className="font-display text-2xl font-bold">{formatParis(b.pickupAt)}</p>
        {b.isOwner && ["draft", "quoted", "confirmed", "accepted"].includes(b.status) && b.pickupAt > new Date() && (
          <Reschedule bookingId={id} current={toParisLocal(b.pickupAt)} offerOpen={share?.status === "offered"} />
        )}
        <p>
          <strong>{b.pickupAddress}</strong>
          <br />→ {b.dropoffAddress}
        </p>
        {navigation && (
          <div className="mb-1 flex flex-col gap-1">
            <a href={navigation.href} target="_blank" rel="noopener noreferrer"
              aria-describedby="gps-information"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-brand px-4 font-semibold text-brand hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              {navigation.label}
            </a>
            <p id="gps-information" className="text-xs text-muted">
              Ouvre Google Maps séparément avec cette adresse. À utiliser à l&apos;arrêt.
            </p>
          </div>
        )}
        <p className="text-sm text-muted">
          {b.passengers} passager{b.passengers > 1 ? "s" : ""} · {b.luggage} bagage{b.luggage > 1 ? "s" : ""}
          {options.length > 0 && ` · ${options.map(([k, q]) => (q > 1 ? `${OPTION_LABELS[k]} × ${q}` : OPTION_LABELS[k])).join(", ")}`}
        </p>
        {isMission ? (
          <p className="text-sm">
            Mission d&apos;assistance
            {b.assistanceCompany && <> : <strong>{b.assistanceCompany}</strong></>}
            {b.fileNumber && ` · dossier ${b.fileNumber}`}
            {b.passengerName && ` · bénéficiaire : ${b.passengerName}`}
          </p>
        ) : fromPlatform && b.platform ? (
          <p className="text-sm">
            Plateforme : <strong>{platformLabel(b.platform)}</strong>
            {b.platformRef && ` · réf. ${b.platformRef}`}
            {b.passengerName && ` · passager : ${b.passengerName}`}
          </p>
        ) : (
          <p className="text-sm">
            Client : <strong>{b.clientName ?? (b.isOwner ? "—" : "client de ton collègue")}</strong>
            {b.passengerName && b.passengerName !== b.clientName && ` · passager : ${b.passengerName}`}
          </p>
        )}
        {b.notes && <p className="rounded-xl bg-sunken p-3 text-sm">{b.notes}</p>}
        {b.isOwner && <div className="mt-2 border-t border-hairline pt-2">
          {b.lines.map((l) => (
            <p key={l.label} className="flex justify-between text-sm">
              <span>{l.label}</span>
              <span className="tabular-nums">{formatEuros(l.cents)}</span>
            </p>
          ))}
          <p className="flex justify-between font-bold">
            <span>{fromPlatform ? "Montant versé par la plateforme" : "Total"}</span>
            <span className="tabular-nums">{formatEuros(b.totalCents)}</span>
          </p>
        </div>}
        {shareCandidate&&!canShare&&<p className="mt-2 rounded-xl bg-accent-soft p-3 text-sm">{shareWindow==="past"?"Départ passé : vérifie la course avant de la confier.":shareWindow==="too_late"?"La prise en charge est dans une heure ou moins. Aucun nouveau partage en ligne n’est possible.":"Horaire à vérifier avant le partage."}</p>}
        {canShare && (
          <Link href={`/espace/courses/${id}/partager`} className="mt-2 flex min-h-12 items-center justify-center rounded-xl bg-ink px-4 font-bold text-surface">
            Partager
          </Link>
        )}
      </section>
      {isDriverPilot(process.env) && (b.isOwner || b.assignedToMe) && (b.passengerPhone || b.clientEmail) && <ContactActions title="Contacter le passager ou le client" phone={b.passengerPhone} email={b.clientEmail} emailLabel="E-mail client" subject={`Relais VTC · ${b.reference}`} message={`Bonjour, je vous contacte concernant la course ${b.reference} avec Relais VTC.`} />}
      {isDriverPilot(process.env) && (b.isOwner || b.assignedToMe) && <TransportArrivalPanel date={toParisLocal(b.pickupAt)} initialKind={flightRef?"flight":trainRef?"train":"flight"} initialNumber={flightRef??trainRef??""}/>}
      {networkQuote && <NetworkQuoteComparison data={networkQuote}/>}
      {publication && <NetworkPublicationForm reference={b.reference} data={publication} converted={!!review&&review.invite_id===publication.selected_id&&review.state.startsWith("offer_")}/> }
      {review && review.invite_id===publication?.selected_id && <><NetworkQuoteReviewStatus review={review} privateView/><NetworkQuoteReviewForm review={review} reference={b.reference} mode="owner"/></>}
      {commissionChoice && <DispatchCommissionChoice bookingId={id} choice={commissionChoice}/>}
      {isDriverPilot(process.env) && b.isOwner && b.channel && !commissionChoice && <p role="status" className="rounded-2xl bg-accent-soft p-3 text-sm">Choix de commission indisponible. Vérifie la migration 0055 du pilote.</p>}
      {b.isOwner && b.status === "draft" && b.pickupAt > new Date() && (
        <ClientRequest networkRequested={networkRequested} bookingId={id} message={b.clientMessage} channel={b.channel} />
      )}
      {b.isOwner && (
        <BookingPartner bookingId={id} current={b.partner} choices={partnerChoices}
          closed={["completed", "no_show", "cancelled"].includes(b.status)} />
      )}
      <RideProgress
        bookingId={id}
        networkRequested={networkRequested}
        status={b.status}
        isOwner={b.isOwner}
        assignedToMe={b.assignedToMe}
        shareOffered={share?.status === "offered"}
        taken={b.assignedToMe || share?.status === "accepted"}
        closing={closing}
        payment={payment}
      />
      {b.isOwner && (b.status === "quoted" || b.status === "draft") && (quoteState==="past"||quoteState==="review"?
        <p role="status" className="rounded-xl bg-accent-soft p-4 text-sm">{quoteState==="past"?"Départ passé : vérifie l’horaire du dossier avant de préparer un devis.":"État du devis à vérifier avant de renouveler son lien."}</p>:
        <QuoteSender
          bookingId={id}
          phone={b.passengerPhone}
          name={b.clientName ?? b.passengerName ?? ""}
          pickupAt={b.pickupAt.toISOString()}
          openUntil={openUntil}
          previous={quoteState==="expired"||quoteState==="revoked"?quoteState:undefined}
          email={b.clientEmail}
        />
      )}
      {(b.assignedToMe || (b.isOwner && !networkRequested && share?.status !== "accepted")) && ["confirmed", "accepted", "en_route", "arrived"].includes(b.status) && (
        <Link href={`/espace/courses/${id}/pancarte`} className="flex min-h-12 items-center justify-center rounded-xl border border-line bg-raised px-4 font-semibold">
          Pancarte d&apos;accueil (nom du passager en grand)
        </Link>
      )}
      <Notify
        phone={b.passengerPhone}
        name={b.passengerName ?? b.clientName ?? ""}
        pickupAddress={b.pickupAddress}
        pickupAt={b.pickupAt.toISOString()}
        vehicleLabel={b.vehicleLabel}
        welcomeSign={Boolean(b.options.welcome_sign)}
        trackingUrl={clientLink}
        reviewUrl={b.isOwner ? reviewLink({ gbpUrl, trackingUrl: clientLink, fromPlatform }) : null}
        initialStep={b.status === "completed" ? "done" : "confirm"}
        templates={templates}
      />
      {isMission && !b.isOwner && b.status === "completed" && (
        <p className="text-sm text-muted">
          {b.assistancePaidOn
            ? `L'assisteur a payé le ${b.assistancePaidOn.slice(8, 10)}/${b.assistancePaidOn.slice(5, 7)} : ta part est due.`
            : "Ta part est versée quand l'assisteur a payé la mission (paiement sur facture, souvent plusieurs semaines après)."}
        </p>
      )}
      {fromPlatform && b.isOwner && (
        <p className="text-sm text-muted">
          Pas de facture au passager : la plateforme le facture. Ta facture à la plateforme dépend de ton contrat avec elle.
        </p>
      )}
      {b.isOwner && !fromPlatform && !isMission && (
        <section className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Link href={`/espace/courses/nouvelle?depuis=${id}&type=retour`} className="flex min-h-12 items-center justify-center rounded-xl border border-line bg-raised px-4 font-semibold">
            Créer la course retour
          </Link>
          <Link href={`/espace/courses/nouvelle?depuis=${id}&type=refaire`} className="flex min-h-12 items-center justify-center rounded-xl border border-line bg-raised px-4 font-semibold">
            Refaire cette course
          </Link>
        </section>
      )}
    </>
  );
}

export default function RidePage(props: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <Link href="/espace/courses" className="text-sm font-semibold text-brand underline">
        ← Mes courses
      </Link>
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Detail {...props} />
      </Suspense>
    </main>
  );
}
