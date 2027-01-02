"use client";

import { toParisLocal } from "@relais/shared";
import { useActionState, useMemo, useState } from "react";
import { AddressField, type Place } from "@/components/address-field";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { eurosToCents } from "@/lib/money-input";
import { createMissionAction } from "../actions";

const box = "min-h-11 w-full rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand";

export function MissionForm({ companies }: { companies: { id: string; name: string; marginBp: number }[] }) {
  const [companyId, setCompanyId] = useState(companies.length === 1 ? companies[0]!.id : "");
  const [fileNumber, setFileNumber] = useState("");
  const [beneficiaryName, setBeneficiaryName] = useState("");
  const [beneficiaryPhone, setBeneficiaryPhone] = useState("");
  const [from, setFrom] = useState<Place | null>(null);
  const [to, setTo] = useState<Place | null>(null);
  const [pickupAt, setPickupAt] = useState(() => toParisLocal(new Date(Date.now() + 3600_000)).slice(0, 16));
  const [passengers, setPassengers] = useState(1);
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [state, action] = useActionState(createMissionAction, null);
  const cents = eurosToCents(amount);
  const payload = useMemo(
    () =>
      JSON.stringify({
        companyId, fileNumber, beneficiaryName, beneficiaryPhone: beneficiaryPhone || undefined,
        pickup: from && { label: from.label, lon: from.lon, lat: from.lat }, dropoff: to && { label: to.label, lon: to.lon, lat: to.lat },
        pickupAt, passengers, amountCents: cents, notes: notes || undefined,
      }),
    [companyId, fileNumber, beneficiaryName, beneficiaryPhone, from, to, pickupAt, passengers, cents, notes],
  );
  const canSave = Boolean(companyId && fileNumber.trim() && beneficiaryName.trim().length >= 2 && from && to && cents && cents >= 100);
  const margin = companies.find((c) => c.id === companyId)?.marginBp;

  return (
    <form action={action} {...keepInput} className="flex flex-col gap-4">
      <input type="hidden" name="payload" value={payload} />
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-muted">Assisteur</span>
          <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} className={box}>
            <option value="">Choisir…</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-muted">Numéro de dossier</span>
          <input value={fileNumber} onChange={(e) => setFileNumber(e.target.value)} maxLength={40} autoComplete="off" className={box} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-muted">Montant accordé par l&apos;assisteur (€)</span>
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="80,00" autoComplete="off" className={box} />
          {margin !== undefined && <span className="text-xs text-muted">Si tu la partages, mets ta commission à {margin / 100} % (marge XCELL de cet assisteur).</span>}
        </label>
      </section>
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
        <h2 className="font-semibold">Bénéficiaire</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Nom</span>
            <input value={beneficiaryName} onChange={(e) => setBeneficiaryName(e.target.value)} maxLength={120} autoComplete="off" className={box} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Téléphone (facultatif)</span>
            <input type="tel" inputMode="tel" value={beneficiaryPhone} onChange={(e) => setBeneficiaryPhone(e.target.value)} autoComplete="off" className={box} />
          </label>
        </div>
        <p className="text-xs text-muted">Aucune donnée de santé : nom, téléphone, horaire et adresses seulement.</p>
      </section>
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
        <AddressField label="Prise en charge" value={from} onSelect={setFrom} near={to} />
        <AddressField label="Destination" value={to} onSelect={setTo} near={from} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Date et heure</span>
            <input type="datetime-local" value={pickupAt} onChange={(e) => setPickupAt(e.target.value)} className={box} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Passagers</span>
            <input type="number" min={1} max={8} value={passengers} onChange={(e) => setPassengers(Math.min(8, Math.max(1, Number(e.target.value) || 1)))} className={box} />
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-muted">Notes (véhicule en panne, garage, consignes…)</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} className="rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand" />
        </label>
      </section>
      <FormMessage state={state} />
      {canSave ? (
        <SubmitButton pending="Enregistrement…">Enregistrer la mission</SubmitButton>
      ) : (
        <button type="button" disabled className="min-h-12 rounded-xl bg-brand px-4 text-base font-bold text-brand-ink opacity-50">
          Enregistrer la mission
        </button>
      )}
    </form>
  );
}
