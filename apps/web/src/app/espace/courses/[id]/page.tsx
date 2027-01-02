import { formatEuros, formatParis, OPTION_LABELS, platformLabel, toParisLocal, type OptionKind } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { STATUS_LABELS, timeLabel } from "@/lib/booking-labels";
import { hasFullApp } from "@/lib/pilot-config";
import { withUser } from "@/lib/db";
import { getDispatchCommissionChoice } from "@/lib/dispatch/commission-choice";
import { getOwnerPublication, getNetworkQuoteReview } from "@/lib/network-publication";
import { NetworkQuoteReviewStatus } from "@/components/network-quote-review";
import { NetworkQuoteReviewForm } from "@/components/network-quote-review-form";
import { NetworkPublicationForm } from "./network-publication-form";
import { getNetworkQuoteComparison } from "@/lib/network-quotes";
import { NetworkQuoteComparison } from "@/components/network-quote-comparison";
import { TransportArrivalPanel } from "@/components/transport-arrival-panel";
import {readTransportReference} from "@/lib/transport-reference";
import { Icon } from "@/components/icons";
import { btn, group, RouteLine, Row } from "@/components/ui";
import { ContactActions } from "@/components/contact-actions";
import { DispatchCommissionChoice } from "./commission-choice";
import { getBooking } from "@/lib/bookings/list";
import { getMyOtherLeg } from "@/lib/bookings/other-leg";
import { getMyGroup, shareable } from "@/lib/bookings/groups";
import { GroupPanel } from "./group";
import { getTemplates } from "@/lib/drivers/messages";
import { getProfile } from "@/lib/drivers/profile";
import { reviewLink } from "@/lib/reviews";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getBookingQuote } from "@/lib/quotes/quotes";
import { quoteSenderStatus } from "@/lib/quotes/pilot-followup";
import { rideNavigation } from "@/lib/rides/navigation";
import { paymentBlocksDeparture,paymentLabel } from "@/lib/payments/required-payment";
import { pilotPaymentStates } from "@/lib/payments/required-payment-server";
import { clientInvoiceVisible } from "@/lib/documents/ride-invoice";
import { getRideClosing } from "@/lib/rides/progress";
import { getRideWaiting } from "@/lib/rides/waiting";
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
import { getNoShowFrom, getNoShowTerms } from "@/lib/rides/no-show";
import { Withdraw } from "./withdraw";
import { getDeadline } from "@/lib/unanswered";
import { getRelay } from "@/lib/rides/relay";
import { RelayPanel } from "./relay";
import { getOrderOfRide } from "@/lib/orders/driver";
import { OrderPanel } from "./order-panel";
import { ORDER_FORM_LIVE } from "@/lib/documents/order-form";
import { getCompliance } from "@/lib/drivers/compliance";
import { OrderFormAlert } from "@/components/order-form-alert";
import {DriverChangeRequestPanel} from "./change-request-panel";
import { listBusy } from "@/lib/calendar/import";
import { getRidePayment } from "@/lib/rides/payments";
import { RidePaymentPanel } from "./payment";
import { getDriverIssue } from "@/lib/rides/issues";
import { DriverIssuePanel } from "./issue";

export const metadata: Metadata = { title: "Course" };

type Search = { deja?: string; mission?: string; nouvelle?: string; partagee?: string; acceptee?: string; suivi?: string; serie?: string; retour?: string; groupe?: string; partagees?: string };

async function Detail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  await connection();
  const driverId = await driverIdOrRedirect();
  const { id } = await params;
  const { deja, mission, nouvelle, partagee, acceptee, suivi, serie, retour, groupe, partagees } = await searchParams;
  const seriesCount = Number(serie);
  const b = await getBooking(driverId, id);
  if (!b) notFound();
  const payments=await pilotPaymentStates(driverId,[b.reference]);
  const payment=payments[b.reference];
  const awaitingPayment=!!payment&&["confirmed","accepted"].includes(b.status)&&paymentBlocksDeparture(payment);
  const navigation = awaitingPayment?null:rideNavigation(b);
  const [share, closing, templates, invoiceVisible] = await Promise.all([getShareState(driverId, id), getRideClosing(driverId, id), getTemplates(driverId), clientInvoiceVisible(driverId, id).catch(() => null)]);
  // Prévenir avant de confirmer : 45 min de trajet et 15 min de marge, comme pour les offres.
  const privateHours = ["draft", "quoted", "confirmed"].includes(b.status) && b.pickupAt > new Date() ? await listBusy(driverId, b.pickupAt, new Date(b.pickupAt.getTime() + 3600_000)) : [];
  const [other, issue, ridePayment] = await Promise.all([b.isOwner ? getMyOtherLeg(driverId, id) : null, getDriverIssue(driverId, id).catch(() => null), b.isOwner && ["completed", "no_show"].includes(b.status) ? getRidePayment(driverId, id).catch(() => null) : null]);
  const party = b.isOwner && !other ? await getMyGroup(driverId, id) : [];
  const partyTotal = party.reduce((sum, r) => sum + (r.status === "cancelled" ? 0 : r.totalCents ?? 0), 0);
  const order = b.isOwner && b.source === "public" ? await getOrderOfRide(driverId, id).catch(() => null) : null;
  const relay = b.isOwner && b.channel ? await getRelay(driverId, id).catch(() => null) : null;
  const noShow = ["arrived", "no_show"].includes(b.status) ? await getNoShowTerms(driverId, id) : null;
  const noShowFrom = ["confirmed", "accepted", "en_route", "arrived"].includes(b.status) ? await getNoShowFrom(driverId, id, b.pickupAt) : null;
  const waiting = ["arrived", "on_board", "completed"].includes(b.status) ? await getRideWaiting(driverId, id) : null;
  const [quote, partnerChoices] = b.isOwner ? await Promise.all([getBookingQuote(driverId, id), listPartnerChoices(driverId)]) : [null, []];
  const quoteState=quoteSenderStatus(b.pickupAt,quote,new Date());
  const openUntil = quote && (quoteState==="open"||quoteState==="soon") ? quote.expiresAt.toISOString() : null;
  const when = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
  const networkRequested = hasFullApp(process.env) && b.channel ? await withUser(driverId, sql=>[sql`SELECT app.booking_network_requested(${id}::uuid) AS requested`]).then(([rows])=>rows[0]?.requested===true).catch(()=>false) : false;
  const [networkQuote, publication] = networkRequested && b.isOwner ? await Promise.all([getNetworkQuoteComparison(driverId,b.reference).catch(()=>null), getOwnerPublication(driverId,b.reference).catch(()=>null)]) : [null,null];
  const review = publication?.selected_id ? await getNetworkQuoteReview(driverId,b.reference,"private").catch(()=>null) : null;
  const commissionChoice = hasFullApp(process.env) && b.isOwner && b.channel ? await getDispatchCommissionChoice(driverId,id).catch(()=>null) : null;
  // Le bon est au nom de celui qui conduit : on ne prévient que lui.
  const drives = b.assignedToMe || (b.isOwner && b.status === "confirmed");
  const incomplete = drives && ORDER_FORM_LIVE.has(b.status) ? (await getCompliance(driverId).catch(() => null))?.missing ?? [] : [];
  const shareWindow=shareWindowStatus(b.pickupAt,new Date());
  const shareCandidate = !order && b.isOwner && b.status === "confirmed" && b.source !== "share" && !share && !(publication?.selected_id && publication.state==="open") && !review?.consented_at && !networkQuote?.has_final_consent && networkQuote?.state!=="open";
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
  const transportReference=readTransportReference(b.notes,b.clientMessage);
  const clientLink = b.trackingToken && !fromPlatform && !isMission ? trackingUrl(await siteOrigin(), b.trackingToken) : null;
  // Annulée, ou client absent sur une course d'avant la règle des 75 % : rien n'est au registre, donc aucun montant à annoncer.
  const absent = b.status === "no_show";
  const closedUnpaid = b.status === "cancelled" || (absent && !noShow);
  const canReschedule = b.isOwner && ["draft", "quoted", "confirmed", "accepted"].includes(b.status) && b.pickupAt > new Date();
  return (
    <>
      <header className="grid gap-1.5">
        <Link href="/espace/courses" className={btn.quiet + " -ml-1 w-fit"}><Icon name="back" className="size-4" />Mes courses</Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-[2rem] leading-[1.1] tabular-nums sm:text-[2.5rem]">{formatParis(b.pickupAt)}</h1>
          <span className="rounded-lg bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand">{awaitingPayment&&payment?paymentLabel(payment):STATUS_LABELS[b.status] ?? b.status}</span>
        </div>
        <p className="text-sm text-muted">{b.reference}</p>
      </header>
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
      {groupe && party.length > 0 && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          {b.status === "quoted" ? `Groupe enregistré en devis : ${party.length} courses, ${formatEuros(partyTotal)}. Crée un seul lien : le client accepte tout d’un coup.` : `Groupe enregistré : ${party.length} courses, ${formatEuros(partyTotal)}. Tu peux maintenant proposer les autres véhicules à tes collègues.`}
        </p>
      )}
      {Number(partagees) > 0 && <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">{Number(partagees) === 1 ? "1 course proposée" : `${Number(partagees)} courses proposées`} au réseau. Tu seras prévenu à chaque véhicule pris.</p>}
      {nouvelle && !groupe && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          {b.status === "quoted"
            ? other ? `Aller-retour enregistré en devis : ${formatEuros(b.totalCents + other.totalCents)}. Crée un seul lien : le client accepte les deux trajets d’un coup.` : `Course enregistrée en devis : ${formatEuros(b.totalCents)}. Crée le lien et envoie-le au client.`
            : fromPlatform
              ? `Course enregistrée. Montant de la plateforme : ${formatEuros(b.totalCents)}.`
              : Number.isInteger(seriesCount) && seriesCount > 1
              ? retour ? `${seriesCount} allers-retours enregistrés, un par semaine à partir de celui-ci. Retrouve-les dans Mes courses.` : `${seriesCount} courses enregistrées, une par semaine à partir de celle-ci. Retrouve-les dans Mes courses.`
              : other ? `Aller-retour enregistré. Prix figé : ${formatEuros(b.totalCents)} l’aller, ${formatEuros(other.totalCents)} le retour.` : `Course enregistrée. Prix figé : ${formatEuros(b.totalCents)}.`}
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
      {b.isOwner && share?.status === "accepted" && (
        <p className="rounded-2xl bg-brand-soft p-4">
          Prise par <strong>{share.acceptedByCompany}</strong> {!closedUnpaid && <> · ta commission {share.commissionBp / 100} %</>}
          {taker && <span className="mt-1 block text-sm">Fiabilité sur 12 mois : {reliabilityLabel(taker)}</span>}
        </p>
      )}
      {!b.isOwner && share && (
        <p className="rounded-2xl bg-brand-soft p-4">
          Course partagée par <strong>{share.fromCompany}</strong>{closedUnpaid ? ". Aucun montant n'est enregistré pour cette course." : <> · {absent && "client absent, "}tu touches <strong>{formatEuros(absent ? noShow?.mineCents ?? 0 : closing.myEarningsCents ?? share.netCents)}</strong></>}
        </p>
      )}
      {!b.isOwner && b.assignedToMe && b.status === "accepted" && b.pickupAt > new Date() && (
        <Withdraw bookingId={id} late={b.pickupAt.getTime() - Date.now() < 24 * 3600_000} />
      )}
      {noShowFrom?.delayUntil && <p role="status" className="rounded-2xl bg-accent-soft p-4"><strong>Client en retard</strong> : arrivée annoncée le {formatParis(noShowFrom.delayUntil)}.</p>}
      {privateHours.length > 0 && <p role="status" className="rounded-2xl bg-accent-soft p-4"><strong>Rendez-vous privé à la même heure</strong> : {privateHours.map((h) => `${timeLabel(h.start)} à ${timeLabel(h.end)}`).join(", ")} dans ton agenda personnel.</p>}
      <OrderFormAlert missing={incomplete} courseId={id} />
      {issue && <DriverIssuePanel bookingId={id} issue={issue} />}
      {hasFullApp(process.env)&&b.isOwner&&<DriverChangeRequestPanel driver={driverId} booking={id}/>}
      <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 grid-cols-1 gap-6">
      <section aria-label="Trajet" className="grid min-w-0 gap-5 rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <RouteLine from={b.pickupAddress} to={b.dropoffAddress} large />
        {(canReschedule || navigation) && (
          <div className="grid gap-2 sm:grid-cols-2">
            {navigation && (
              <a href={navigation.href} target="_blank" rel="noopener noreferrer" aria-describedby="gps-information" className={btn.secondary}>
                {navigation.label}
              </a>
            )}
            {canReschedule && <Reschedule bookingId={id} current={toParisLocal(b.pickupAt)} offerOpen={share?.status === "offered"} />}
            {navigation && (
              <p id="gps-information" className="text-xs text-muted sm:col-span-2">
                Ouvre Google Maps séparément avec cette adresse. À utiliser à l&apos;arrêt.
              </p>
            )}
          </div>
        )}
        <div className="grid gap-1.5">
        <p className="text-muted">
          {b.passengers} passager{b.passengers > 1 ? "s" : ""}, {b.luggage} bagage{b.luggage > 1 ? "s" : ""}
          {options.length > 0 && `, ${options.map(([k, q]) => (q > 1 ? `${OPTION_LABELS[k]} × ${q}` : OPTION_LABELS[k])).join(", ")}`}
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
          <p>
            Client : <strong>{b.clientName ?? (b.isOwner ? "—" : "client de ton collègue")}</strong>
            {b.passengerName && b.passengerName !== b.clientName && ` · passager : ${b.passengerName}`}
          </p>
        )}
        </div>
        {b.notes && <p className="rounded-xl bg-sunken p-3 text-sm">{b.notes}</p>}
        {b.isOwner && <div className="grid gap-1.5 border-t border-hairline pt-4">
          {b.lines.map((l) => (
            <p key={l.label} className="flex justify-between text-sm">
              <span>{l.label}</span>
              <span className="tabular-nums">{formatEuros(l.cents)}</span>
            </p>
          ))}
          <p className="flex items-baseline justify-between gap-4 font-medium">
            <span>{fromPlatform ? "Montant versé par la plateforme" : "Total"}</span>
            <span className="font-display text-2xl font-medium tabular-nums">{formatEuros(b.totalCents)}</span>
          </p>
        </div>}
        {shareCandidate&&!canShare&&<p className="rounded-xl bg-accent-soft p-3 text-sm">{shareWindow==="past"?"Départ passé : vérifie la course avant de la confier.":shareWindow==="too_late"?"La prise en charge est dans une heure ou moins. Aucun nouveau partage en ligne n’est possible.":"Horaire à vérifier avant le partage."}</p>}
        {canShare && (
          <Link href={`/espace/courses/${id}/partager`} className={btn.primary}>
            Partager à un collègue
          </Link>
        )}
      </section>
      {other && <nav aria-label="Aller-retour" className={group}><Row href={`/espace/courses/${other.id}`} detail={`${formatParis(other.pickupAt)}, ${formatEuros(other.totalCents)}, ${(STATUS_LABELS[other.status] ?? other.status).toLowerCase()}`}>{other.isReturn ? "Voir le retour" : "Voir l’aller"}</Row></nav>}
      {party.length > 0 && <GroupPanel bookingId={id} rides={party} totalCents={partyTotal} toShare={shareable(party, id).length} zero={hasFullApp(process.env)} />}
      {(b.isOwner || b.assignedToMe) && (ORDER_FORM_LIVE.has(b.status) || (b.isOwner && b.status === "completed")) && <nav aria-label="Bon de commande" className={group}><Row href={`/espace/courses/${id}/bon`} detail="À montrer en cas de contrôle">Bon de commande</Row></nav>}
      {order && ["confirmed", "accepted"].includes(b.status) && <OrderPanel bookingId={id} canRelease={order.canRelease} />}
      {relay && (relay.relayed || relay.canRelay) && <RelayPanel bookingId={id} instant={relay.instant} relayed={relay.relayed} />}
      {/* Répondre au client est l'action urgente : juste sous le trajet. */}
      {b.isOwner && b.status === "draft" && b.pickupAt > new Date() && (
        <ClientRequest networkRequested={networkRequested} bookingId={id} message={b.clientMessage} channel={b.channel} deadline={b.channel ? await getDeadline(driverId, id).catch(() => null) : null} />
      )}
      {ridePayment && <RidePaymentPanel bookingId={id} payment={ridePayment} />}
      <RideProgress
        fromXcell={!!order}
        bookingId={id}
        networkRequested={networkRequested}
        status={b.status}
        isOwner={b.isOwner}
        assignedToMe={b.assignedToMe}
        shareOffered={share?.status === "offered"}
        taken={b.assignedToMe || share?.status === "accepted"}
        closing={closing}
        invoiceVisible={invoiceVisible}
        payment={payment}
        noShow={noShow}
        noShowFrom={noShowFrom}
        waiting={waiting}
        pickupAt={b.pickupAt}
      />
      {b.isOwner && !fromPlatform && !isMission && ["draft", "quoted", "confirmed", "accepted"].includes(b.status) && (
        <Link href={`/espace/documents/nouveau?course=${b.id}`} className={btn.quiet + " w-fit"}>Devis PDF à l’en-tête de ma société</Link>
      )}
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
      {networkQuote && <NetworkQuoteComparison data={networkQuote}/>}
      {publication && <NetworkPublicationForm reference={b.reference} data={publication} converted={!!review&&review.invite_id===publication.selected_id&&review.state.startsWith("offer_")}/> }
      {review && review.invite_id===publication?.selected_id && <><NetworkQuoteReviewStatus review={review} privateView/><NetworkQuoteReviewForm review={review} reference={b.reference} mode="owner"/></>}
      {commissionChoice && !order && <DispatchCommissionChoice bookingId={id} choice={commissionChoice}/>}
      {hasFullApp(process.env) && b.isOwner && b.channel && !commissionChoice && <p role="status" className="rounded-2xl bg-accent-soft p-3 text-sm">Choix de commission indisponible. Réessaie dans un instant.</p>}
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
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-6">
      {hasFullApp(process.env) && (b.isOwner || b.assignedToMe) && (b.passengerPhone || b.clientEmail) && <ContactActions title="Contacter le passager ou le client" phone={b.passengerPhone} email={b.clientEmail} emailLabel="E-mail client" subject={`Relais VTC · ${b.reference}`} message={`Bonjour, je vous contacte concernant la course ${b.reference} avec Relais VTC.`} />}
      {hasFullApp(process.env) && (b.isOwner || b.assignedToMe) && <TransportArrivalPanel date={toParisLocal(b.pickupAt)} reference={transportReference} delayFor={noShowFrom?.delayUntil !== undefined ? id : undefined}/>}
      {/* Une fois la course finie, le collègue n'a plus le nom ni le téléphone du passager : c'est le détenteur qui le remercie. */}
      {(b.isOwner || b.passengerName) && <Notify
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
        />}
      {(b.assignedToMe || (b.isOwner && !networkRequested && share?.status !== "accepted")) && ["confirmed", "accepted", "en_route", "arrived"].includes(b.status) && (
        <Link href={`/espace/courses/${id}/pancarte`} className={btn.secondary}>
          Afficher la pancarte d&apos;accueil
        </Link>
      )}
      {b.isOwner && (
        <BookingPartner bookingId={id} current={b.partner} choices={partnerChoices}
          closed={["completed", "no_show", "cancelled"].includes(b.status)} />
      )}
      {b.isOwner && !fromPlatform && !isMission && (
        <nav aria-label="Réutiliser cette course" className={group}>
          {!other && party.length === 0 && <Row href={`/espace/courses/nouvelle?depuis=${id}&type=retour`}>Créer la course retour</Row>}
          <Row href={`/espace/courses/nouvelle?depuis=${id}&type=refaire`}>Refaire cette course</Row>
          {hasFullApp(process.env) && <Row href="/espace/propositions/partages">Suivre mes partages</Row>}
        </nav>
      )}
        </div>
      </div>
    </>
  );
}

export default function RidePage(props: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-10 pt-4 sm:px-6">
      <Suspense fallback={<RelaisLoader />}>
        <Detail {...props} />
      </Suspense>
    </main>
  );
}
