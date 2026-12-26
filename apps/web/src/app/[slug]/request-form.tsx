"use client";

import { formatEuros, NO_SHOW_BP, noShowWaitMin, OPTION_LABELS, toParisLocal, WAITING_SLICE_CENTS, WAITING_SLICE_MIN, waitingFreeMin, waitLabel, SEAT_KEYS, seatNeedsForBooking, seatBookingIssue, type RideDraft, type OptionKind } from "@relais/shared";
import Link from "next/link";
import { localDateLabel } from "@/lib/local-date-label";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { AddressField, type Place } from "@/components/address-field";
import { Field, FormMessage, keepInput, SubmitButton } from "@/components/form";
import { BookingProgress, BookingRouteSummary, RouteAddressFields, swapPlaces } from "@/components/reservation-journey";
import { Stepper } from "@/components/stepper";
import {TRANSPORT_LOCATIONS} from "@/lib/transport-types";
import type {BookingContactPrefill} from "@/lib/booking-contact";
import { estimateAction, submitRequestAction, type EstimateState, type RequestState } from "./actions";
import { sendPilotSubmission, type PilotSubmission } from "./pilot-submission";

export type RetainedBookingJourney={from:Place|null;to:Place|null;pickupAt:string;passengers:number;luggage:number;requestedSeats?:Partial<Record<OptionKind,number>>};
type Props = {
  slug: string; seats: number | null; vehicle?: string | null; options: Partial<Record<OptionKind, number>>; partnerCode?: string | null; fromQr?: boolean;
  initialFrom?: Place | null; initialTo?: Place | null; initialPickupAt?: string; initialPassengers?:number; initialLuggage?:number; pilot?: boolean; accountBooking?: boolean; historyBooking?:boolean; initialRoute?: {from:string;to:string}; initialContact?:BookingContactPrefill; assistantDraft?:RideDraft; onChangeDriver?:(journey:RetainedBookingJourney)=>void;
  /** Dans le portail, qui affiche déjà les étapes. */
  embedded?: boolean;
};

const inputClass = "min-h-11 rounded-xl border border-line bg-surface px-3 text-base";

export function RequestForm({ slug, seats, vehicle, options, partnerCode, fromQr = false, initialFrom = null, initialTo = null, pilot = false, accountBooking = false, historyBooking = false, initialRoute, initialContact, initialPickupAt = "", initialPassengers = 1, initialLuggage = 1, assistantDraft, onChangeDriver, embedded = false }: Props) {
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [addressRevision, setAddressRevision] = useState(0);
  const [pickupAt, setPickupAt] = useState(initialPickupAt);
  const [passengers, setPassengers] = useState(initialPassengers);
  const [luggage, setLuggage] = useState(initialLuggage);
  const [chosen, setChosen] = useState<Partial<Record<OptionKind, number>>>(()=>seatNeedsForBooking(assistantDraft));
  const [result, setResult] = useState<{ key: string; value: EstimateState } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const router = useRouter();
  const requestId = useRef<string | null>(null);
  const pilotAttempt = useRef<PilotSubmission>({ requestId: null, retry: null });
  const [state, submit, sending] = useActionState(async (previous: RequestState, form: FormData): Promise<RequestState> => {
    if (pilot) return sendPilotSubmission(pilotAttempt.current, previous, form, submitRequestAction, () => crypto.randomUUID());
    try {
      requestId.current ??= crypto.randomUUID();
      form.set("requestId", requestId.current);
      return await submitRequestAction(previous, form);
    } catch {
      return { ...previous, error: "L’envoi n’a pas pu être vérifié. Réessayez sans quitter cette page : la même demande ne sera pas créée deux fois." };
    }
  }, null);
  const confirmationHref = state?.confirmationHref;
  const frozen = pilot && Boolean(state?.deliveryUnknown || state?.conflict);
  useEffect(() => { if (confirmationHref) router.replace(confirmationHref); }, [confirmationHref, router]);
  useEffect(() => {
    if (!pilot || !state?.deliveryUnknown) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pilot, state?.deliveryUnknown]);
  const [networkPreference,setNetworkPreference]=useState<"usual"|"network">("usual");
  const [contact, setContact] = useState(() => ({ clientName: "", phone: "", email: "", ...(pilot&&(accountBooking||historyBooking)&&initialContact?initialContact:{}), flight: initialFrom&&/a[ée]roport|airport/i.test(initialFrom.label)?assistantDraft?.flightNumber??"":"", train:initialFrom&&/\bgare\b|sncf/i.test(initialFrom.label)?assistantDraft?.trainNumber??"":"", message: assistantDraft?.notes?.slice(0,400)??"" }));
  const [flightContext,setFlightContext]=useState({date:"",location:"",departureDate:""});
  const [trainContext,setTrainContext]=useState({date:"",location:""});
  const [reviewKey, setReviewKey] = useState<string | null>(null);
  const review = useRef<HTMLHeadingElement>(null);
  const priceAlert = useRef<HTMLParagraphElement>(null);
  const [startedAt] = useState(() => String(Date.now()));
  const minDate = useMemo(() => toParisLocal(new Date(Date.now() + 65 * 60 * 1000)), []);

  const {unsupported:unsupportedSeats,excess:excessSeats}=seatBookingIssue(chosen,options,passengers);
  const seatBlock=unsupportedSeats.length>0||excessSeats;
  const ride = useMemo(() => from && to && pickupAt && !seatBlock ? { pickup: from, dropoff: to, pickupAt, passengers, luggage, options: chosen } : null,
    [from, to, pickupAt, passengers, luggage, chosen,seatBlock]);
  const rideKey = ride ? JSON.stringify({...ride,...(accountBooking?{networkPreference}:{})}) : "";
  const resultKey = JSON.stringify([slug, rideKey, attempt]);

  useEffect(() => {
    if (!ride) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const value = await estimateAction(slug, ride,accountBooking && networkPreference==="network");
        if (active) setResult({ key: resultKey, value });
      } catch {
        if (active) setResult({ key: resultKey, value: { error: "Le prix n’est pas disponible pour l’instant." } });
      }
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [ride, resultKey, slug,accountBooking,networkPreference]);

  const updated = state?.rideKey === rideKey ? state?.quoteUpdate : undefined;
  const estimate = updated ?? (result?.key === resultKey ? result.value : null);
  const priced = estimate && "totalCents" in estimate ? estimate : null;
  const showReview = reviewKey === resultKey && !!priced;
  const airportPickup = !!from && /a[ée]roport|airport/i.test(from.label);
  const trainPickup=pilot&&!!from&&!airportPickup&&/\bgare\b|sncf/i.test(from.label);
  const updateContact = (name: keyof typeof contact, value: string) => setContact((v) => ({ ...v, [name]: value }));
  useEffect(() => { if (showReview) review.current?.focus(); }, [showReview]);
  useEffect(() => { if (updated) priceAlert.current?.focus(); }, [updated]);

  function reverseRoute() {
    if (sending || frozen || confirmationHref) return;
    const next = swapPlaces(from,to);
    if (!next) return;
    setFrom(next.from); setTo(next.to);
    setAddressRevision(n=>n+1); // force la remise à jour des textes internes des deux champs.
    setReviewKey(null); setResult(null); setAttempt(n=>n+1);
  }

  return (
    <div className="flex flex-col gap-5">
      {onChangeDriver&&<button type="button" disabled={sending||frozen||!!confirmationHref} onClick={()=>onChangeDriver({from,to,pickupAt,passengers,luggage,requestedSeats:Object.fromEntries(SEAT_KEYS.flatMap(k=>(chosen[k]??0)>0?[[k,chosen[k]]]:[]))})} className="relais-action min-h-11 w-fit rounded-xl border border-brand px-3 text-sm font-semibold text-brand disabled:opacity-40">Choisir un autre chauffeur</button>}
      {embedded ? null : pilot ? <BookingProgress review={showReview}/> : <ol aria-label="Étapes de la réservation" className="grid grid-cols-2 gap-2 text-sm font-semibold">
        <li aria-current={!showReview ? "step" : undefined} className={`rounded-xl px-3 py-2 ${!showReview ? "bg-brand-soft text-brand" : "bg-sunken text-muted"}`}>1. Trajet et options</li>
        <li aria-current={showReview ? "step" : undefined} className={`rounded-xl px-3 py-2 ${showReview ? "bg-brand-soft text-brand" : "bg-sunken text-muted"}`}>2. Récapitulatif</li>
      </ol>}
      <fieldset hidden={showReview} disabled={sending || frozen} className="min-w-0 space-y-4 rounded-2xl border border-line bg-raised p-4 sm:p-6">
        <legend className="sr-only">Votre trajet</legend>
        <h2 className="text-xl font-bold">Votre trajet</h2>
        {accountBooking && <fieldset className="grid gap-2 rounded-2xl border border-line bg-surface p-3" disabled={sending || frozen || !!confirmationHref}>
            <legend className="px-1 text-sm font-bold">Quel chauffeur souhaitez-vous ?</legend>
            <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${networkPreference==="usual"?"border-brand bg-brand-soft":"border-line bg-raised"}`}><input type="radio" name="networkPreference" value="usual" checked={networkPreference==="usual"} onChange={()=>setNetworkPreference("usual")} className="mt-1 size-4 accent-brand"/><span><strong>Mon chauffeur habituel</strong><span className="block text-xs text-muted">Demande adressée à votre chauffeur référent.</span></span></label>
            <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${networkPreference==="network"?"border-brand bg-brand-soft":"border-line bg-raised"}`}><input type="radio" name="networkPreference" value="network" checked={networkPreference==="network"} onChange={()=>setNetworkPreference("network")} className="mt-1 size-4 accent-brand"/><span><strong>Un autre chauffeur du réseau</strong><span className="block text-xs text-muted">Votre référent garde votre dossier et recherche un collègue disponible. Prix et chauffeur à confirmer.</span></span></label>
          </fieldset>}
        {pilot ? <RouteAddressFields from={from} to={to} onFrom={setFrom} onTo={setTo} onSwap={reverseRoute} revision={addressRevision} disabled={sending||frozen||!!confirmationHref} initialFromText={accountBooking?initialRoute?.from:undefined} initialToText={accountBooking?initialRoute?.to:undefined}/> : <>
          <AddressField label="Départ" value={from} onSelect={setFrom} />
          <AddressField label="Arrivée" value={to} onSelect={setTo} />
        </>}
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-semibold text-muted">Date et heure de prise en charge</span>
          <input type="datetime-local" value={pickupAt} min={minDate} onChange={(e) => setPickupAt(e.target.value)} className={`${inputClass} w-full min-w-0`} />
          <span className="text-xs text-muted">Heure de Paris, au moins une heure à l’avance.</span>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <Stepper label="Passagers" value={passengers} min={1} max={seats ?? 8} onChange={setPassengers} />
          <Stepper label="Bagages" value={luggage} min={0} max={10} onChange={setLuggage} />
        </div>
        {unsupportedSeats.length>0&&<div role="alert" className="grid gap-2 rounded-xl bg-accent-soft p-3 text-sm"><p className="font-semibold">Ce chauffeur ne peut pas chiffrer tous les sièges demandés.</p><p>Choisissez un autre chauffeur ou corrigez votre besoin. Aucune réservation ne peut être envoyée avec une option non proposée.</p>{unsupportedSeats.map(k=><div key={k} className="flex flex-wrap items-center justify-between gap-2"><span>{chosen[k]} × {OPTION_LABELS[k]}</span><button type="button" className="min-h-11 font-semibold underline" onClick={()=>setChosen(v=>{const n={...v};delete n[k];return n;})}>Retirer si non nécessaire</button></div>)}</div>}
        {excessSeats&&<p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm">Le nombre de sièges enfants dépasse le nombre de passagers. Corrigez les quantités.</p>}
        {Object.keys(options).length > 0 && (
          <details open={assistantDraft&&SEAT_KEYS.some(k=>(chosen[k]??0)>0)?true:undefined} className="rounded-xl border border-line px-3 pb-2">
            <summary className="min-h-11 cursor-pointer content-center font-semibold">Options du trajet{Object.keys(chosen).length > 0 ? ` (${Object.keys(chosen).length})` : ""}</summary>
            {Object.entries(options).map(([kind, cents]) => {
              const k = kind as OptionKind;
              if(pilot&&SEAT_KEYS.some(seat=>seat===k))return <div key={k} className="grid gap-1 border-t border-hairline py-2"><Stepper label={OPTION_LABELS[k]} value={chosen[k]??0} min={0} max={Math.min(passengers,3)} onChange={value=>setChosen(v=>{const n={...v};if(value>0)n[k]=value;else delete n[k];return n;})}/><p className="text-right text-xs text-muted">{cents===0?"Offert":formatEuros(cents)+" par siège"}</p></div>;
              return <label key={k} className="flex min-h-11 items-center gap-3 border-t border-hairline text-sm">
                <input type="checkbox" className="size-4 accent-brand" checked={chosen[k] !== undefined} onChange={(e) => {
                  const checked = e.target.checked;
                  setChosen((c) => { const next = { ...c }; if (checked) next[k] = 1; else delete next[k]; return next; });
                }} />
                <span className="grow">{OPTION_LABELS[k]}</span><span className="text-muted">{cents === 0 ? "Offert" : formatEuros(cents)}</span>
              </label>;
            })}
          </details>
        )}
      </fieldset>
      {!showReview && (
        <section aria-label="Prix du trajet" className={ride ? "sticky bottom-2 z-20 rounded-2xl bg-deep p-4 text-surface" : "text-sm text-muted"}>
          <div aria-live="polite">
            {!ride && <p className="text-sm">{seatBlock?"Vérifiez les sièges enfants avant de calculer le prix.":"Indiquez les adresses, la date et l’heure pour voir le prix."}</p>}
            {ride && !estimate && <p className="text-sm">Calcul du prix…</p>}
            {estimate && "error" in estimate && <p className="text-sm text-accent-soft">{estimate.error}</p>}
            {priced && <div className="flex items-center justify-between gap-3">
              <span className="text-sm">{priced.routeSource === "estimation" ? "Estimation TTC" : "Prix calculé TTC"}</span>
              <strong className="font-display text-2xl tabular-nums">{formatEuros(priced.totalCents)}</strong>
            </div>}
          </div>
          {estimate && "error" in estimate && <button type="button" className="mt-1 min-h-11 text-sm font-semibold underline" onClick={() => setAttempt((n) => n + 1)}>Recalculer</button>}
          {pilot && priced?.routeSource==="ign" && <p className="mt-2 text-xs text-mist">Itinéraire routier IGN, hors trafic en temps réel.</p>}
          {pilot && priced?.routeSource==="estimation" && <p className="mt-2 text-xs text-mist">Prix indicatif : le chauffeur devra confirmer le prix final.</p>}
          {priced && <button type="button" className="relais-action mt-3 min-h-12 w-full rounded-xl bg-mint px-4 font-semibold text-deep" onClick={() => setReviewKey(resultKey)}>Vérifier ma demande</button>}
        </section>
      )}
      {showReview && priced && ride && (
        <form action={submit} {...keepInput} aria-busy={sending} className="flex flex-col gap-4 rounded-2xl border border-line bg-raised p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <h2 ref={review} tabIndex={-1} className="text-xl font-bold">Vérifiez votre trajet</h2>
            <button disabled={sending || frozen || !!confirmationHref} type="button" className="min-h-11 text-sm font-semibold text-brand underline disabled:opacity-50" onClick={() => setReviewKey(null)}>Modifier le trajet</button>
          </div>
          {pilot ? <BookingRouteSummary from={from?.label??""} to={to?.label??""} pickupAt={pickupAt} passengers={passengers} luggage={luggage} vehicle={vehicle} seats={seats} network={accountBooking?networkPreference:undefined}/> : <div className="grid gap-1 rounded-xl bg-sunken p-4 text-sm">
            <p className="font-semibold">{from?.label} → {to?.label}</p>
            <p>{localDateLabel(pickupAt)}, heure de Paris</p>
            <p>{passengers} passager{passengers > 1 ? "s" : ""}, {luggage} bagage{luggage > 1 ? "s" : ""}{vehicle ? ` · ${vehicle}` : ""}</p>
            {accountBooking && <p className="font-semibold text-brand">{networkPreference==="network"?"Demande à un autre chauffeur du réseau":"Demande à votre chauffeur référent"}</p>}
            {seats && <p className="text-muted">Véhicule : {seats} places. Le chauffeur confirme la capacité bagages.</p>}
          </div>}
          {updated && !frozen && (
            <p role="alert" ref={priceAlert} tabIndex={-1} className="rounded-xl bg-accent-soft p-3 text-sm font-semibold">
              Le prix ou le mode de calcul a changé. Rien n’a été envoyé. Vérifiez le nouveau prix avant de poursuivre.
            </p>
          )}
          <section aria-label="Détail du prix" className="grid gap-2 border-y border-line py-3">
            <p className="flex items-center justify-between gap-3 font-semibold">{priced.routeSource === "estimation" ? "Estimation TTC" : "Prix calculé TTC"}
              <strong className="font-display text-2xl tabular-nums">{formatEuros(priced.totalCents)}</strong>
            </p>
            {priced.routeSource === "ign" && <p className="text-sm text-muted">Distance routière calculée par IGN (BD TOPO), sans trafic en temps réel.</p>}
            {priced.routeSource === "estimation" && <p className="text-sm text-muted">Le trajet routier n’a pas pu être calculé. Le chauffeur vous confirme le prix final avant réservation.</p>}
            <details className="text-sm">
              <summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">Voir le détail du prix</summary>
              <dl className="grid gap-1">{priced.lines.map((l, i) => <div key={i} className="flex justify-between gap-2"><dt>{l.label}</dt><dd className="shrink-0">{formatEuros(l.cents)}</dd></div>)}</dl>
            </details>
          </section>
          <h3 className="text-lg font-bold">Vos coordonnées</h3>
          {pilot&&(accountBooking||historyBooking)&&initialContact&&(initialContact.clientName||initialContact.phone||initialContact.email)&&<p className="rounded-xl bg-brand-soft p-3 text-sm text-brand">Les coordonnées de votre compte sont préremplies. Vous pouvez les modifier pour ce trajet.</p>}
          <input type="hidden" name="slug" value={slug} />
          {historyBooking && <input type="hidden" name="accountBooking" value="unlinked"/>}
           {accountBooking && <><input type="hidden" name="accountBooking" value="yes" /><input type="hidden" name="networkPreference" value={networkPreference}/></>}
          <input type="hidden" name="ride" value={rideKey} />
          <input type="hidden" name="displayedTotal" value={priced.totalCents} />
          <input type="hidden" name="displayedRouteSource" value={priced.routeSource} />
          <input type="hidden" name="startedAt" value={startedAt} />
          {partnerCode && <input type="hidden" name="partnerCode" value={partnerCode} />}
          {fromQr && <input type="hidden" name="channel" value="qr" />}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>Site web<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>
          <Field disabled={sending || frozen || !!confirmationHref} label="Nom" name="clientName" autoComplete="name" required maxLength={80} value={contact.clientName} onChange={(e) => updateContact("clientName", e.target.value)} />
          <Field disabled={sending || frozen || !!confirmationHref} label="Téléphone" name="phone" type="tel" autoComplete="tel" required maxLength={30} value={contact.phone} onChange={(e) => updateContact("phone", e.target.value)} />
          <Field disabled={sending || frozen || !!confirmationHref} label="E-mail (facultatif)" name="email" type="email" autoComplete="email" maxLength={120} value={contact.email} onChange={(e) => updateContact("email", e.target.value)} />
          {airportPickup && (
            <Field disabled={sending || frozen || !!confirmationHref} label="Numéro de vol (facultatif)" name="flight" maxLength={20} value={contact.flight}
              onChange={(e) => updateContact("flight", e.target.value)} hint="Il aide le chauffeur à préparer le rendez-vous à l’arrivée." />
          )}
          {trainPickup&&<Field disabled={sending||frozen||!!confirmationHref} label="Numéro de train (facultatif)" name="train" maxLength={6} value={contact.train} onChange={e=>updateContact("train",e.target.value.replace(/\D/g,""))} hint="Transmis à votre chauffeur pour vérifier l’arrivée en gare."/>}
          {pilot&&((airportPickup&&contact.flight.trim())||(trainPickup&&contact.train.trim()))&&<details className="rounded-xl border border-line bg-sunken p-3">
            <summary className="min-h-11 cursor-pointer content-center text-sm font-bold text-brand">Préciser l’arrivée du voyage (facultatif)</summary>
            <div className="mt-2 grid gap-3">
              <p className="text-xs text-muted">Indiquez la date et le lieu qui figurent sur votre billet. Ils peuvent différer de l’heure de prise en charge. Ces précisions sont transmises au chauffeur sans modifier votre trajet.</p>
              <label className="grid gap-1 text-sm font-semibold">Date d’arrivée du voyage<input name="transportArrivalDate" type="date" disabled={sending||frozen||!!confirmationHref} value={airportPickup?flightContext.date:trainContext.date} onChange={e=>airportPickup?setFlightContext(v=>({...v,date:e.target.value})):setTrainContext(v=>({...v,date:e.target.value}))} className={`${inputClass} w-full min-w-0`}/></label>
              <label className="grid gap-1 text-sm font-semibold">{airportPickup?"Aéroport d’arrivée":"Gare d’arrivée"}<select name="transportLocation" disabled={sending||frozen||!!confirmationHref} value={airportPickup?flightContext.location:trainContext.location} onChange={e=>airportPickup?setFlightContext(v=>({...v,location:e.target.value})):setTrainContext(v=>({...v,location:e.target.value}))} className={`${inputClass} w-full min-w-0`}><option value="">Choisir le lieu d’arrivée</option>{TRANSPORT_LOCATIONS[airportPickup?"flight":"train"].map(([code,label])=><option key={code} value={code}>{label} ({code})</option>)}</select></label>
              {airportPickup&&<label className="grid gap-1 text-sm font-semibold">Date de départ du vol (si différente)<input name="transportDepartureDate" type="date" disabled={sending||frozen||!!confirmationHref} max={flightContext.date||undefined} value={flightContext.departureDate} onChange={e=>setFlightContext(v=>({...v,departureDate:e.target.value}))} className={`${inputClass} w-full min-w-0`}/></label>}
              <p className="text-xs text-muted">Si vous ne connaissez pas le lieu ou la date d’arrivée, laissez ces précisions vides et conservez seulement le numéro.</p>
            </div>
          </details>}
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Précisions (facultatif)</span>
            <textarea disabled={sending || frozen || !!confirmationHref} name="message" maxLength={pilot&&((airportPickup&&flightContext.date&&flightContext.location)||(trainPickup&&trainContext.date&&trainContext.location))?410:460} rows={2} placeholder="Point de rendez-vous, bagages volumineux…" value={contact.message}
              onChange={(e) => updateContact("message", e.target.value)} className={`${inputClass} py-2`} />
          </label>
          <FormMessage state={state} />
          {state?.deliveryUnknown && pilot && <p className="rounded-xl bg-sunken p-3 text-sm text-muted">Vos coordonnées, le trajet et le prix sont conservés dans cet onglet pour rejouer exactement le même envoi. Ne fermez pas la page et ne créez pas une nouvelle demande.</p>}
          <p className="text-sm text-muted">Aucun paiement maintenant. Votre course n’est réservée qu’après confirmation du chauffeur. Attente : {waitingFreeMin(from?.label ?? "")} min gratuites, puis {formatEuros(WAITING_SLICE_CENTS)} par tranche de {WAITING_SLICE_MIN} min entamée. Le chauffeur vous attend {waitLabel(noShowWaitMin(from?.label ?? ""))} après l’heure prévue ; ensuite, si vous êtes absent, {NO_SHOW_BP / 100} % du prix reste dû. <Link href="/confidentialite" target={frozen ? "_blank" : undefined} rel={frozen ? "noopener noreferrer" : undefined} className="underline">Confidentialité</Link></p>
          <div className="sticky bottom-2 z-20 grid rounded-2xl bg-raised p-1 shadow-lg">
            {confirmationHref ? (
              <Link href={confirmationHref} className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">Voir ma demande</Link>
            ) : state?.conflict && pilot ? (
              <p className="px-3 py-2 text-sm font-semibold text-ink">Envoi bloqué pour éviter une demande en double.</p>
            ) : <SubmitButton pending={state?.deliveryUnknown && pilot ? "Vérification…" : "Envoi…"}>{state?.deliveryUnknown && pilot ? "Vérifier mon envoi" : <>{updated ? "Accepter ce prix et envoyer" : "Envoyer ma demande"} · {formatEuros(priced.totalCents)}</>}</SubmitButton>}
          </div>
        </form>
      )}
    </div>
  );
}
