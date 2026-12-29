"use client";
import {Icon} from "./icons";
import {localDateLabel} from "@/lib/local-date-label";
import { AddressField, type Place } from "./address-field";
import {AddressProximityControl,useAddressProximity} from "./address-proximity";
import type {SavedPlace} from "@/lib/saved-places";

const phases = ["Trajet", "Vérification", "Envoi de la demande"];
export function BookingProgress({review}: {review: boolean}) {
  const active = review ? 1 : 0;
  return <ol aria-label="Étapes de la réservation" className="grid grid-cols-3 gap-2">
    {phases.map((label,i)=><li key={label} aria-current={i===active?"step":undefined} className="grid min-w-0 content-start gap-1.5">
      <span aria-hidden="true" className={`h-1 rounded-full ${i<=active?"bg-brand":"bg-line"}`}/>
      <div className="flex items-start gap-1.5">
        <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${i<=active?"bg-brand text-brand-ink":"bg-sunken text-muted"}`}>{i<active?"✓":i+1}</span>
        <span className={`text-xs leading-tight ${i===active?"font-bold text-brand":"font-medium text-muted"}`}>{label}</span>
      </div>
    </li>)}
  </ol>;
}

type Summary = { from: string; to: string; pickupAt: string; passengers: number; luggage: number; vehicle?: string | null; seats?: number | null; network?: "usual" | "network"; instant?: boolean; returnAt?: string | null };
export function BookingRouteSummary({from,to,pickupAt,passengers,luggage,vehicle,seats,network,instant,returnAt}:Summary) {
  return <section aria-label="Récapitulatif du trajet" className="relais-reveal overflow-hidden rounded-2xl border border-hairline bg-surface">
    <div className="relative grid gap-5 p-4">
      <span aria-hidden="true" className="absolute left-[22px] top-8 bottom-9 w-px bg-brand/40"/>
      <div className="relative flex items-start gap-3"><span aria-hidden="true" className="mt-1 grid size-3 shrink-0 place-items-center rounded-full border-2 border-brand bg-raised"/><div className="min-w-0"><p className="text-xs font-semibold text-muted">Départ</p><p className="mt-1 break-words font-bold">{from}</p></div></div>
      <div className="relative flex items-start gap-3"><span aria-hidden="true" className="mt-1 size-3 shrink-0 rounded-full bg-brand"/><div className="min-w-0"><p className="text-xs font-semibold text-muted">Arrivée</p><p className="mt-1 break-words font-bold">{to}</p></div></div>
    </div>
    <dl className="grid grid-cols-2 gap-3 border-t border-line p-4 text-sm">
      <div className="col-span-2"><dt className="text-xs font-semibold text-muted">Prise en charge, heure de Paris</dt><dd className="mt-1 font-semibold">{localDateLabel(pickupAt)}</dd></div>
      {returnAt && <div className="col-span-2"><dt className="text-xs font-semibold text-muted">Retour, même trajet dans l’autre sens</dt><dd className="mt-1 font-semibold">{localDateLabel(returnAt)}</dd></div>}
      <div><dt className="flex items-center gap-1.5 text-xs text-muted"><Icon name="clients" className="size-4 text-brand"/>Passagers</dt><dd className="font-bold tabular-nums">{passengers}</dd></div>
      <div><dt className="flex items-center gap-1.5 text-xs text-muted"><Icon name="luggage" className="size-4 text-brand"/>Bagages</dt><dd className="font-bold tabular-nums">{luggage}</dd></div>
      {vehicle && network!=="network" && <div className="col-span-2"><dt className="flex items-center gap-1.5 text-xs text-muted"><Icon name="rides" className="size-4 text-brand"/>Véhicule proposé</dt><dd className="font-semibold">{vehicle}{seats ? `, ${seats} places` : ""}</dd></div>}
      {network==="usual" && <div className="col-span-2"><dt className="text-xs text-muted">Chauffeur demandé</dt><dd className="font-bold text-brand">Votre chauffeur habituel</dd></div>}
      {network==="network" && <div className="col-span-2 rounded-xl bg-brand-soft p-3"><dt className="text-xs font-semibold text-brand">Préférence de réservation</dt><dd className="mt-1 font-bold text-brand">Autre chauffeur du réseau</dd><p className="mt-1 text-xs text-muted">Prix et chauffeur à confirmer. Votre chauffeur habituel garde votre dossier.</p></div>}
      {network!=="network" && Boolean(seats) && !instant && <p className="col-span-2 text-xs text-muted">Le chauffeur confirme la capacité bagages.</p>}
    </dl>
  </section>;
}
export function swapPlaces(from: Place | null,to: Place | null): {from:Place;to:Place}|null {
  return from && to ? {from:to,to:from} : null;
}

type RouteProps = {from:Place|null;to:Place|null;onFrom:(p:Place|null)=>void;onTo:(p:Place|null)=>void;onSwap:()=>void;revision:number;disabled:boolean;initialFromText?:string;initialToText?:string;
  /** Saisie chauffeur : adresses lues dans une demande, à rechercher tout de suite puis à confirmer. */
  draft?:{fromWarning:boolean;toWarning:boolean};saved?:readonly SavedPlace[]};
export function RouteAddressFields({from,to,onFrom,onTo,onSwap,revision,disabled,initialFromText,initialToText,draft,saved}:RouteProps) {
  const first=revision===0||!!draft;
  const proximity=useAddressProximity(disabled);
  return <div className="grid gap-2">
    <div className="relative grid gap-4">
    <span aria-hidden="true" className="absolute left-[6px] top-12 bottom-8 w-px bg-brand/35"/>
    <div className="relative flex min-w-0 items-start gap-3">
      <span aria-hidden="true" className="mt-11 size-3 shrink-0 rounded-full border-2 border-brand bg-raised"/>
      <div className="min-w-0 grow"><AddressField key={`from-${revision}`} label="Départ" value={from} onSelect={onFrom} initialText={first?initialFromText:undefined} warning={draft?.fromWarning} deferInitialSearch={!draft&&!!initialFromText&&revision===0} sharedOrigin={proximity.origin} near={to} saved={saved} disabled={disabled}/></div>
    </div>
    <div className="relative flex min-w-0 items-start gap-3">
      <span aria-hidden="true" className="mt-11 size-3 shrink-0 rounded-full bg-brand"/>
      <div className="min-w-0 grow"><AddressField key={`to-${revision}`} label="Arrivée" value={to} onSelect={onTo} initialText={first?initialToText:undefined} warning={draft?.toWarning} deferInitialSearch={!draft&&!!initialToText&&revision===0} sharedOrigin={proximity.origin} near={from} saved={saved} disabled={disabled}/></div>
      <button type="button" disabled={disabled||!from||!to} aria-label="Inverser le départ et l’arrivée" title="Inverser le départ et l’arrivée" onClick={onSwap}
        className="relais-action mt-[1.625rem] grid size-12 shrink-0 place-items-center rounded-xl text-brand hover:bg-brand-soft disabled:opacity-35">
        <Icon name="swap" className="size-6"/>
      </button>
    </div>
    </div>
    <div className="pl-6"><AddressProximityControl proximity={proximity} disabled={disabled}/></div>
  </div>;
}
