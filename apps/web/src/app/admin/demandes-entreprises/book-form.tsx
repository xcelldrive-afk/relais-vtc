"use client";
import { useActionState, useMemo, useState } from "react";
import type { Place } from "@/components/address-field";
import { RouteAddressFields, swapPlaces } from "@/components/reservation-journey";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { Stepper } from "@/components/stepper";
import { btn } from "@/components/ui";
import { bookRide } from "./actions";

const box = "min-h-12 w-full rounded-xl border border-line bg-raised px-3 text-base";

/** Dernière étape : adresses exactes, puis la course au prix du devis. */
export function BookForm({ org, id, pickup, dropoff, passengers, price }: { org: string; id: string; pickup: string; dropoff: string; passengers: number; price: string }) {
  const [state, action] = useActionState(bookRide.bind(null, org, id), null);
  const [from, setFrom] = useState<Place | null>(null), [to, setTo] = useState<Place | null>(null);
  const [revision, setRevision] = useState(0), [luggage, setLuggage] = useState(1), [vehicle, setVehicle] = useState(passengers > 4 ? "van" : "berline"), [notes, setNotes] = useState("");
  function reverse() { const s = swapPlaces(from, to); if (!s) return; setFrom(s.from); setTo(s.to); setRevision((n) => n + 1); }
  const payload = useMemo(() => JSON.stringify({
    pickup: from && { label: from.label, lon: from.lon, lat: from.lat }, dropoff: to && { label: to.label, lon: to.lon, lat: to.lat },
    luggage, vehicleCategory: vehicle, notes: notes || undefined,
  }), [from, to, luggage, vehicle, notes]);
  return <details className="rounded-xl border border-brand/40 p-4" open>
    <summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">Créer la course à {price}</summary>
    <form action={action} {...keepInput} className="mt-2 grid gap-4">
      <input type="hidden" name="payload" value={payload} />
      <p className="text-sm text-muted">Choisis les adresses exactes dans les suggestions. Le prix est celui du devis, il ne se modifie pas ici.</p>
      <RouteAddressFields from={from} to={to} onFrom={setFrom} onTo={setTo} onSwap={reverse} revision={revision} disabled={false} initialFromText={pickup} initialToText={dropoff} draft={{ fromWarning: !from, toWarning: !to }} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Stepper label="Bagages" value={luggage} min={0} max={12} onChange={setLuggage} />
        <label className="grid gap-1.5 text-sm font-medium text-muted">Véhicule
          <select value={vehicle} onChange={(e) => setVehicle(e.target.value)} className={`${box} text-ink`}><option value="berline">Berline</option><option value="van">Van</option><option value="premium">Premium</option><option value="electrique">Électrique</option></select>
        </label>
      </div>
      <label className="grid gap-1.5 text-sm font-medium text-muted">Notes pour le chauffeur
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} className="rounded-xl border border-line bg-raised p-3 text-base text-ink" />
      </label>
      <FormMessage state={state} />
      {from && to ? <SubmitButton pending="Création…">Créer la course</SubmitButton> : <button type="button" disabled className={btn.primary}>Choisis les deux adresses</button>}
    </form>
  </details>;
}
