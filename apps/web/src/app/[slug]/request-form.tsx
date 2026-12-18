"use client";

import { formatEuros, OPTION_LABELS, toParisLocal, type OptionKind } from "@relais/shared";
import Link from "next/link";
import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { AddressField, type Place } from "@/components/address-field";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { Stepper } from "@/components/stepper";
import { estimateAction, submitRequestAction, type EstimateState } from "./actions";

type Props = {
  slug: string; seats: number | null; options: Partial<Record<OptionKind, number>>; partnerCode?: string | null; fromQr?: boolean;
  /** Aéroport ou gare déjà choisi depuis une page de l'annuaire. */
  initialFrom?: Place | null; initialTo?: Place | null;
};

/** Demande de réservation (vouvoiement) : trajet, prix fixe affiché, puis coordonnées. */
export function RequestForm({ slug, seats, options, partnerCode, fromQr = false, initialFrom = null, initialTo = null }: Props) {
  const [from, setFrom] = useState<Place | null>(initialFrom);
  const [to, setTo] = useState<Place | null>(initialTo);
  const [pickupAt, setPickupAt] = useState("");
  const [passengers, setPassengers] = useState(1);
  const [luggage, setLuggage] = useState(1);
  const [chosen, setChosen] = useState<Partial<Record<OptionKind, number>>>({});
  const [estimate, setEstimate] = useState<EstimateState | null>(null);
  const [pending, startTransition] = useTransition();
  const [state, submit] = useActionState(submitRequestAction, null);
  const [startedAt] = useState(() => String(Date.now()));
  const minDate = useMemo(() => toParisLocal(new Date(Date.now() + 65 * 60 * 1000)), []);

  const ride = useMemo(
    () => (from && to && pickupAt ? { pickup: from, dropoff: to, pickupAt, passengers, luggage, options: chosen } : null),
    [from, to, pickupAt, passengers, luggage, chosen],
  );

  // Le prix se met à jour dès que le trajet est complet.
  useEffect(() => {
    setEstimate(null);
    if (!ride) return;
    const t = setTimeout(() => startTransition(async () => setEstimate(await estimateAction(slug, ride))), 300);
    return () => clearTimeout(t);
  }, [ride, slug]);

  const offered = Object.entries(options) as [OptionKind, number][];
  const priced = estimate && "totalCents" in estimate ? estimate : null;

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-4 rounded-2xl bg-raised p-4">
        <h2 className="font-display text-lg font-bold">Votre trajet</h2>
        <AddressField label="Départ" value={from} onSelect={setFrom} />
        <AddressField label="Arrivée" value={to} onSelect={setTo} />
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-muted">Date et heure de prise en charge</span>
          <input
            type="datetime-local"
            value={pickupAt}
            min={minDate}
            onChange={(e) => setPickupAt(e.target.value)}
            className="min-h-11 rounded-xl border border-line bg-surface px-3 text-base"
          />
          <span className="text-xs text-muted">Au moins une heure à l&apos;avance.</span>
        </label>
        <div className="grid grid-cols-2 gap-4">
          <Stepper label="Passagers" value={passengers} min={1} max={seats ?? 8} onChange={setPassengers} />
          <Stepper label="Bagages" value={luggage} min={0} max={10} onChange={setLuggage} />
        </div>
        {offered.length > 0 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="pb-1 text-sm font-semibold text-muted">Options</legend>
            {offered.map(([kind, cents]) => (
              <label key={kind} className="flex min-h-11 items-center gap-3 rounded-xl border border-line px-3">
                <input
                  type="checkbox"
                  checked={chosen[kind] !== undefined}
                  onChange={(e) =>
                    setChosen((c) => {
                      const next = { ...c };
                      if (e.target.checked) next[kind] = 1;
                      else delete next[kind];
                      return next;
                    })
                  }
                />
                <span className="flex-1">{OPTION_LABELS[kind]}</span>
                <span className="text-sm text-muted">{cents === 0 ? "offert" : formatEuros(cents)}</span>
              </label>
            ))}
          </fieldset>
        )}
      </section>

      <section aria-live="polite" className="rounded-2xl bg-ink p-4 text-surface">
        {!ride && <p className="text-sm opacity-80">Indiquez le départ, l&apos;arrivée, la date et l&apos;heure pour voir le prix.</p>}
        {ride && pending && <p className="text-sm opacity-80">Calcul du prix…</p>}
        {ride && !pending && estimate && "error" in estimate && <p className="font-semibold text-accent">{estimate.error}</p>}
        {ride && !pending && priced && (
          <div className="flex items-baseline justify-between">
            <span className="text-sm opacity-80">Prix fixe, TTC</span>
            <span className="font-display text-3xl font-bold tabular-nums">{formatEuros(priced.totalCents)}</span>
          </div>
        )}
      </section>

      {priced && ride && (
        <form action={submit} className="flex flex-col gap-4 rounded-2xl bg-raised p-4">
          <h2 className="font-display text-lg font-bold">Vos coordonnées</h2>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="ride" value={JSON.stringify(ride)} />
          <input type="hidden" name="startedAt" value={startedAt} />
          {partnerCode && <input type="hidden" name="partnerCode" value={partnerCode} />}
          {fromQr && <input type="hidden" name="channel" value="qr" />}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>
              Site web
              <input type="text" name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <Field label="Nom" name="clientName" autoComplete="name" required />
          <Field label="Téléphone" name="phone" type="tel" autoComplete="tel" required hint="Le chauffeur vous appelle ou vous écrit pour confirmer." />
          <Field label="E-mail (facultatif)" name="email" type="email" autoComplete="email" />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Message (facultatif)</span>
            <textarea name="message" maxLength={500} rows={3} placeholder="Numéro de vol ou de train, précisions…" className="rounded-xl border border-line bg-surface px-3 py-2 text-base" />
          </label>
          <FormMessage state={state} />
          <SubmitButton pending="Envoi…">Envoyer ma demande · {formatEuros(priced.totalCents)}</SubmitButton>
          <p className="text-xs text-muted">
            Vos coordonnées sont transmises à ce chauffeur pour organiser la course, et à personne d&apos;autre. Le chauffeur confirme la course avant de partir. Paiement directement au chauffeur.{" "}
            <Link href="/confidentialite" className="underline">
              Politique de confidentialité
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
