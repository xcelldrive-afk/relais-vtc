"use client";

import { OPTION_LABELS, RIDE_PLATFORMS, toParisLocal, type OptionKind, type RideDraft } from "@relais/shared";
import { useActionState, useMemo, useState } from "react";
import { TransportArrivalPanel } from "@/components/transport-arrival-panel";
import {readTransportReference} from "@/lib/transport-reference";
import type { Place } from "@/components/address-field";
import { RouteAddressFields, swapPlaces } from "@/components/reservation-journey";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { eurosToCents } from "@/lib/money-input";
import { PastePanel, type IntakeReader } from "../nouvelle/paste-panel";
import { createPlatformRideAction } from "./actions";

type Vehicle = "berline" | "van";
const box = "min-h-11 w-full rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand";

function Counter({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-semibold text-muted">{label}</span>
      <div className="flex min-h-11 items-center justify-between rounded-xl border border-line bg-raised">
        <button type="button" aria-label={`Moins : ${label}`} onClick={() => onChange(Math.max(min, value - 1))} className="h-11 w-11 text-xl">
          −
        </button>
        <span className="font-semibold tabular-nums" aria-live="polite">
          {value}
        </span>
        <button type="button" aria-label={`Plus : ${label}`} onClick={() => onChange(Math.min(max, value + 1))} className="h-11 w-11 text-xl">
          +
        </button>
      </div>
    </div>
  );
}

export function PlatformRideForm({ transportPilot = false, reader }: { transportPilot?: boolean; reader?: IntakeReader } = {}) {
  const [submissionId] = useState(() => crypto.randomUUID());
  const [version, setVersion] = useState(0);
  const [addressRevision, setAddressRevision] = useState(0);
  const [platform, setPlatform] = useState("");
  const [platformRef, setPlatformRef] = useState("");
  const [from, setFrom] = useState<Place | null>(null);
  const [to, setTo] = useState<Place | null>(null);
  const [fromText, setFromText] = useState("");
  const [toText, setToText] = useState("");
  const [pickupAt, setPickupAt] = useState(() => toParisLocal(new Date(Date.now() + 2 * 3600_000)).slice(0, 14) + "00");
  const [passengers, setPassengers] = useState(1);
  const [luggage, setLuggage] = useState(1);
  const [vehicle, setVehicle] = useState<Vehicle>("berline");
  const [passengerName, setPassengerName] = useState("");
  const [passengerPhone, setPassengerPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [state, action] = useActionState(createPlatformRideAction, null);

  function reverse() {
    const next = swapPlaces(from, to);
    if (!next) return;
    setFrom(next.from);
    setTo(next.to);
    setAddressRevision((v) => v + 1);
  }

  function applyDraft(d: RideDraft) {
    setFrom(null);
    setTo(null);
    setFromText(d.pickupAddress ?? "");
    setToText(d.dropoffAddress ?? "");
    if (d.pickupAt) setPickupAt(d.pickupAt);
    if (d.passengers) setPassengers(d.passengers);
    if (d.luggage !== null) setLuggage(d.luggage);
    setVehicle(d.vehicleCategory === "van" ? "van" : "berline");
    if (d.clientName) setPassengerName(d.clientName);
    if (d.clientPhone) setPassengerPhone(d.clientPhone);
    // Les extras sont gérés par la plateforme : ils vont dans les notes, pas dans le prix.
    const extras = (Object.keys(d.options) as OptionKind[]).map((k) => OPTION_LABELS[k]);
    setNotes([d.flightNumber && `Vol ${d.flightNumber}`, d.trainNumber && `Train ${d.trainNumber}`, extras.length > 0 && extras.join(", "), d.notes].filter(Boolean).join(" · "));
    setVersion((v) => v + 1);
    setAddressRevision((v) => v + 1);
  }

  const cents = eurosToCents(amount);
  const payload = useMemo(
    () =>
      JSON.stringify({
        submissionId,
        platform,
        platformRef,
        pickup: from && { label: from.label, lon: from.lon, lat: from.lat },
        dropoff: to && { label: to.label, lon: to.lon, lat: to.lat },
        pickupAt,
        passengers,
        luggage,
        vehicleCategory: vehicle,
        passengerName,
        passengerPhone: passengerPhone || undefined,
        amountCents: cents,
        notes: notes || undefined,
      }),
    [submissionId, platform, platformRef, from, to, pickupAt, passengers, luggage, vehicle, passengerName, passengerPhone, cents, notes],
  );
  const canSave = Boolean(platform && platformRef.trim() && from && to && passengerName.trim().length >= 2 && cents && cents >= 100);

  return (
    <div className="flex flex-col gap-4">
      <PastePanel onDraft={(d) => applyDraft(d)} reader={reader} />

      <form action={action} {...keepInput} className="flex flex-col gap-4">
        <input type="hidden" name="payload" value={payload} />
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
          <h2 className="font-semibold">Réservation</h2>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Plateforme</span>
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} className={box}>
              <option value="">Choisir…</option>
              {RIDE_PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Référence sur la plateforme</span>
            <input value={platformRef} onChange={(e) => setPlatformRef(e.target.value)} maxLength={60} autoComplete="off" className={box} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Montant que la plateforme te verse (€)</span>
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="42,50" autoComplete="off" className={box} />
            <span className="text-xs text-muted">Repris tel quel, sans ta grille de prix. Indique ce que tu touches, après la commission de la plateforme.</span>
          </label>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
          <RouteAddressFields from={from} to={to} onFrom={setFrom} onTo={setTo} onSwap={reverse} revision={addressRevision} disabled={false}
            initialFromText={fromText} initialToText={toText} draft={{ fromWarning: !from && fromText !== "", toWarning: !to && toText !== "" }} />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Date et heure de prise en charge</span>
            <input type="datetime-local" value={pickupAt} onChange={(e) => setPickupAt(e.target.value)} className={box} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Counter label="Passagers" value={passengers} min={1} max={8} onChange={setPassengers} />
            <Counter label="Bagages" value={luggage} min={0} max={12} onChange={setLuggage} />
          </div>
          <div role="group" aria-label="Véhicule" className="grid grid-cols-2 gap-1 rounded-xl bg-sunken p-1">
            {(["berline", "van"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={vehicle === v} onClick={() => setVehicle(v)} className={`min-h-11 rounded-lg font-semibold ${vehicle === v ? "bg-raised" : ""}`}>
                {v === "berline" ? "Berline" : "Van"}
              </button>
            ))}
          </div>
        </section>

        {transportPilot && <TransportArrivalPanel key={`transport-${version}-${pickupAt.slice(0,10)}`} date={pickupAt} reference={readTransportReference(notes)} onReference={value=>{if(notes.includes(value))return true;const next=[notes,value].filter(Boolean).join(" · ");if(next.length>500)return false;setNotes(next);return true;}}/>}

        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
          <h2 className="font-semibold">Passager</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-muted">Nom (pour la pancarte)</span>
              <input value={passengerName} onChange={(e) => setPassengerName(e.target.value)} maxLength={120} autoComplete="off" className={box} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-muted">Téléphone (facultatif)</span>
              <input type="tel" inputMode="tel" value={passengerPhone} onChange={(e) => setPassengerPhone(e.target.value)} autoComplete="off" className={box} />
            </label>
          </div>
          <p className="text-xs text-muted">Le passager reste celui de la plateforme : il n&apos;entre pas dans ton fichier clients.</p>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Notes (vol, extras, point de rendez-vous…)</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} className="rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand" />
          </label>
        </section>

        <FormMessage state={state} />
        {canSave ? (
          <SubmitButton pending="Enregistrement…">Enregistrer la course</SubmitButton>
        ) : (
          <button type="button" disabled className="min-h-12 rounded-xl bg-brand px-4 text-base font-bold text-brand-ink opacity-50">
            Enregistrer la course
          </button>
        )}
      </form>
    </div>
  );
}
