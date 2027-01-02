"use client";

import { formatEuros, OPTION_LABELS, RETURN_NOTE, toParisLocal, type DraftField, type OptionKind, type RideDraft } from "@relais/shared";
import { useActionState, useEffect, useMemo, useState } from "react";
import { ReturnField, returnReady } from "@/components/return-field";
import { Stepper } from "@/components/stepper";
import { TransportArrivalPanel } from "@/components/transport-arrival-panel";
import {readTransportReference} from "@/lib/transport-reference";
import type { Place } from "@/components/address-field";
import { RouteAddressFields, swapPlaces } from "@/components/reservation-journey";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { btn } from "@/components/ui";
import { GroupField, newGroup, type GroupChoice } from "./group-field";
import { groupError } from "@/lib/bookings/group-split";
import { createBookingAction, estimateAction, type Estimate } from "./actions";
import { PastePanel, type IntakeReader, type MatchedClient } from "./paste-panel";
import { pickClient, type ClientChoice } from "./pick-client";
import type { RideTemplate } from "@/lib/bookings/template";

type Vehicle = "berline" | "van" | "premium" | "electrique";
const VEHICLES: readonly string[] = ["berline", "van", "premium", "electrique"];

const box = (warn: boolean) =>
  `min-h-11 w-full rounded-xl border bg-raised px-3 text-base outline-none focus:border-brand ${warn ? "border-accent" : "border-line"}`;
const Warn = ({ on }: { on: boolean }) =>
  on ? <span className="ml-2 rounded-md bg-accent-soft px-1.5 py-0.5 text-xs font-semibold text-ink">À vérifier</span> : null;

function Counter({ label, value, min, max, onChange, warn }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; warn: boolean }) {
  return <Stepper label={label} value={value} min={min} max={max} warning={warn} onChange={onChange} />;
}

type PartnerChoice = { id: string; name: string; commissionBp: number };

export function NewRideForm({ offered, initialClient, partners = [], template = null, transportPilot = false, reader }: {
  offered: Partial<Record<OptionKind, number>>; initialClient?: MatchedClient | null; partners?: PartnerChoice[]; template?: RideTemplate | null; transportPilot?: boolean; reader?: IntakeReader;
}) {
  const t = template;
  const [submissionId] = useState(() => crypto.randomUUID());
  const [version, setVersion] = useState(0);
  const [addressRevision, setAddressRevision] = useState(0);
  const [from, setFrom] = useState<Place | null>(t?.pickup ?? null);
  const [to, setTo] = useState<Place | null>(t?.dropoff ?? null);
  const [fromText, setFromText] = useState(t?.pickup.label ?? "");
  const [toText, setToText] = useState(t?.dropoff.label ?? "");
  const [pickupAt, setPickupAt] = useState(() => t?.pickupAt ?? toParisLocal(new Date(Date.now() + 2 * 3600_000)).slice(0, 14) + "00");
  // `null` : trajet simple ; "" : retour voulu, heure à donner.
  const [returnAt, setReturnAt] = useState<string | null>(null);
  const [returnNotes, setReturnNotes] = useState("");
  const [passengers, setPassengers] = useState(t?.passengers ?? 1);
  const [luggage, setLuggage] = useState(t?.luggage ?? 1);
  // `null` : un seul véhicule.
  const [party, setParty] = useState<GroupChoice | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle>(t && VEHICLES.includes(t.vehicleCategory) ? (t.vehicleCategory as Vehicle) : "berline");
  const [options, setOptions] = useState<Partial<Record<OptionKind, number>>>(t?.options ?? {});
  const [choices, setChoices] = useState<OptionKind[][]>([]);
  const [missing, setMissing] = useState<OptionKind[]>(t?.missing ?? []);
  const [client, setClient] = useState<ClientChoice>(() => {
    const c = t?.client ?? initialClient;
    return c ? { kind: "existing", client: c } : { kind: "new", fullName: "", phone: "" };
  });
  const [notes, setNotes] = useState("");
  // L'heure d'une course retour ou refaite est toujours à vérifier.
  const [uncertain, setUncertain] = useState<Set<DraftField>>(() => new Set<DraftField>(t ? ["pickupAt"] : []));
  const [estimateResult, setEstimateResult] = useState<{ key: string; estimate: Estimate } | null>(null);
  const [estimateRetry, setEstimateRetry] = useState(0);
  const [mode, setMode] = useState<"confirm" | "quote">("confirm");
  const [repeat, setRepeat] = useState(0);
  const [partnerId, setPartnerId] = useState(t?.partnerId && partners.some((p) => p.id === t.partnerId) ? t.partnerId : "");
  const [state, action] = useActionState(createBookingAction, null);

  const offeredKinds = Object.keys(offered) as OptionKind[];
  const warn = (f: DraftField) => uncertain.has(f);
  const clear = (f: DraftField) => setUncertain((s) => (s.has(f) ? new Set([...s].filter((x) => x !== f)) : s));

  // L'ancien prix ne doit jamais permettre d'enregistrer un nouveau trajet.
  const estimateKey = from && to && pickupAt.length === 16 && returnReady(returnAt, pickupAt) && (!party || !groupError(party, vehicle))
    ? JSON.stringify({ from: { lon: from.lon, lat: from.lat }, to: { lon: to.lon, lat: to.lat }, pickupAt, ...(returnAt ? { returnAt } : {}), ...(party ? { vehicles: party.vehicles } : {}), options })
    : "";
  const estimate = estimateKey && estimateResult?.key === estimateKey ? estimateResult.estimate : null;
  useEffect(() => {
    if (!estimateKey) return;
    let live = true;
    const input: Parameters<typeof estimateAction>[0] = JSON.parse(estimateKey);
    const wait = setTimeout(() => {
      void estimateAction(input)
        .then((result) => { if (live) setEstimateResult({ key: estimateKey, estimate: result }); })
        .catch(() => { if (live) setEstimateResult({ key: estimateKey, estimate: { error: "Impossible de calculer le prix. Vérifie ta connexion et réessaie." } }); });
    }, 300);
    return () => {
      live = false;
      clearTimeout(wait);
    };
  }, [estimateKey, estimateRetry]);

  function reverse() {
    const next = swapPlaces(from, to);
    if (!next) return;
    setFrom(next.from);
    setTo(next.to);
    setAddressRevision((v) => v + 1);
  }

  function applyDraft(d: RideDraft, matched: MatchedClient | null) {
    setFrom(null);
    setTo(null);
    setFromText(d.pickupAddress ?? "");
    setToText(d.dropoffAddress ?? "");
    // Heure non lue : champ vide, jamais l'heure de la demande précédente.
    setPickupAt(d.pickupAt ?? "");
    // Lecture par une IA extérieure : le retour n’est signalé que dans les notes.
    setReturnAt(d.returnAt ?? (/\bretour\b/i.test(d.notes ?? "") ? "" : null));
    setReturnNotes("");
    if (d.passengers) setPassengers(d.passengers);
    setParty(d.group ? newGroup(d.group.people, d.group.luggage ?? d.group.people, d.vehicleCategory) : null);
    if (d.luggage !== null) setLuggage(d.luggage);
    setVehicle(d.vehicleCategory);
    const next: Partial<Record<OptionKind, number>> = {};
    const notOffered: OptionKind[] = [];
    for (const [k, q] of Object.entries(d.options) as [OptionKind, number][]) {
      if (offered[k] !== undefined) next[k] = q;
      else notOffered.push(k);
    }
    const pending: OptionKind[][] = [];
    for (const group of d.optionChoices) {
      const ok = group.filter((k) => offered[k] !== undefined);
      if (ok.length === 1) next[ok[0]!] = (next[ok[0]!] ?? 0) + 1;
      else if (ok.length > 1) pending.push(ok);
      else notOffered.push(...group);
    }
    setOptions(next);
    setChoices(pending);
    setMissing([...new Set(notOffered)]);
    setClient((c) => pickClient(c, matched, d));
    const extra = [d.flightNumber && `Vol ${d.flightNumber}`, d.trainNumber && `Train ${d.trainNumber}`, d.returnAt === undefined ? d.notes : d.notes?.replace(RETURN_NOTE, "").trim()].filter(Boolean).join(" · ");
    setNotes(extra);
    // Les adresses collées sont toujours à confirmer en choisissant une suggestion.
    setUncertain(new Set<DraftField>([...d.uncertain, "pickupAddress", "dropoffAddress"]));
    setVersion((v) => v + 1);
    setAddressRevision((v) => v + 1);
  }

  const payload = useMemo(
    () =>
      JSON.stringify({
        submissionId,
        pickup: from && { label: from.label, lon: from.lon, lat: from.lat },
        dropoff: to && { label: to.label, lon: to.lon, lat: to.lat },
        pickupAt,
        ...(returnAt !== null ? { returnAt, returnNotes: returnNotes || undefined } : {}),
        passengers,
        luggage,
        vehicleCategory: vehicle,
        options,
        client: client.kind === "existing" ? { id: client.client.id } : { fullName: client.fullName, phone: client.phone || undefined },
        notes: notes || undefined,
        mode,
        partnerId: partnerId || undefined,
        ...(party ? { group: party } : {}),
        repeatWeeks: mode === "confirm" && !party ? repeat : 0,
      }),
    [submissionId, from, to, pickupAt, returnAt, returnNotes, party, passengers, luggage, vehicle, options, client, notes, mode, partnerId, repeat],
  );

  const canSave = Boolean(from && to && estimate && !("error" in estimate) && choices.length === 0);

  return (
    <div className="flex flex-col gap-4">
      <PastePanel onDraft={applyDraft} reader={reader} />

      <form action={action} {...keepInput} onSubmit={(event) => { if (!canSave) event.preventDefault(); }} className="flex flex-col gap-4">
        <input type="hidden" name="payload" value={payload} />
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
          <RouteAddressFields from={from} to={to} revision={addressRevision} disabled={false} onSwap={reverse}
            initialFromText={fromText} initialToText={toText} draft={{ fromWarning: warn("pickupAddress"), toWarning: warn("dropoffAddress") }}
            onFrom={(p) => { setFrom(p); if (p) clear("pickupAddress"); }}
            onTo={(p) => { setTo(p); if (p) clear("dropoffAddress"); }} />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">
              Date et heure de prise en charge
              <Warn on={warn("pickupAt")} />
            </span>
            <input
              type="datetime-local"
              value={pickupAt}
              onChange={(e) => {
                setPickupAt(e.target.value);
                clear("pickupAt");
              }}
              className={box(warn("pickupAt"))}
            />
          </label>
          <ReturnField key={`retour-${version}`} value={returnAt} pickupAt={pickupAt} min={pickupAt} onChange={setReturnAt} />
          {party ? <GroupField key={`groupe-${version}`} value={party} vehicle={vehicle} warn={warn("passengers")} onChange={(g) => { setParty(g); clear("passengers"); }} /> : <><div className="grid grid-cols-2 gap-3">
            <Counter label="Passagers" value={passengers} min={1} max={8} warn={warn("passengers")} onChange={(n) => (setPassengers(n), clear("passengers"))} />
            <Counter label="Bagages" value={luggage} min={0} max={12} warn={warn("luggage")} onChange={(n) => (setLuggage(n), clear("luggage"))} />
          </div>
          <button type="button" onClick={() => { setParty(newGroup(Math.max(9, passengers), Math.max(9, luggage), "van")); setVehicle("van"); }} className={`${btn.quiet} -my-2 justify-self-start self-start`}>Plus de 8 personnes ? Prévoir plusieurs véhicules</button></>}
          <div role="group" aria-label="Véhicule" className={`grid grid-cols-2 gap-1 rounded-xl p-1 ${warn("vehicleCategory") ? "bg-accent-soft" : "bg-sunken"}`}>
            {(["berline", "van"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={vehicle === v}
                onClick={() => { setVehicle(v); clear("vehicleCategory"); if (party) setParty(newGroup(party.people, party.luggage, v)); }}
                className={`min-h-11 rounded-lg font-semibold ${vehicle === v ? "bg-raised" : ""}`}
              >
                {v === "berline" ? "Berline" : "Van"}
              </button>
            ))}
          </div>
        </section>

        {transportPilot && <TransportArrivalPanel key={`transport-${version}-${pickupAt.slice(0,10)}`} date={pickupAt} reference={readTransportReference(notes)} onReference={value=>{if(notes.includes(value))return true;const next=[notes,value].filter(Boolean).join(" · ");if(next.length>500)return false;setNotes(next);return true;}}/>}

        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
          <h2 className="font-semibold">
            Options
            <Warn on={warn("options")} />
          </h2>
          {party && offeredKinds.length > 0 && <p className="text-sm text-muted">Pour le véhicule 1. Elles sont comptées une seule fois.</p>}
          {offeredKinds.length === 0 && <p className="text-sm text-muted">Tu ne proposes aucune option pour l&apos;instant (Mes tarifs).</p>}
          {choices.map((group, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-xl border border-accent bg-accent-soft p-3">
              <p className="text-sm">Quel siège pour l&apos;enfant ?</p>
              <div className="grid grid-cols-2 gap-2">
                {group.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setOptions((o) => ({ ...o, [k]: (o[k] ?? 0) + 1 }));
                      setChoices((c) => c.filter((_, j) => j !== i));
                    }}
                    className="min-h-11 rounded-xl border border-line bg-raised font-semibold"
                  >
                    {OPTION_LABELS[k]}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {missing.length > 0 && (
            <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm">Tu ne proposes pas : {missing.map((k) => OPTION_LABELS[k].toLowerCase()).join(", ")}.</p>
          )}
          {offeredKinds.map((k) => (
            <div key={k} className="grid items-end gap-2 rounded-xl border border-hairline bg-surface p-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <Stepper label={OPTION_LABELS[k]} value={options[k] ?? 0} min={0} max={4}
                onChange={(n) => { setOptions((o) => ({ ...o, [k]: n || undefined })); clear("options"); }} />
              <p className="text-sm text-muted sm:pb-3">{offered[k] ? formatEuros(offered[k]!) + " / unité" : "Offert"}</p>
            </div>
          ))}
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
          <h2 className="font-semibold">Client</h2>
          {client.kind === "existing" ? (
            <div className="flex items-center justify-between gap-3">
              <p>
                <strong>{client.client.fullName}</strong> · déjà {client.client.rideCount} course{client.client.rideCount > 1 ? "s" : ""}
              </p>
              <button type="button" onClick={() => setClient({ kind: "new", fullName: "", phone: "" })} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">
                Autre client
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-muted">
                  Nom du client
                  <Warn on={warn("clientName")} />
                </span>
                <input value={client.fullName} onChange={(e) => setClient({ ...client, fullName: e.target.value })} autoComplete="off" className={box(warn("clientName"))} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-muted">
                  Téléphone
                  <Warn on={warn("clientPhone")} />
                </span>
                <input type="tel" inputMode="tel" value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} autoComplete="off" className={box(warn("clientPhone"))} />
              </label>
            </div>
          )}
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Notes {returnAt !== null ? "pour l’aller" : "pour la course"} (vol, code d&apos;accès…)</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} className="rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand" />
          </label>
          {returnAt !== null && <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Notes pour le retour (vol, train…)</span>
            <textarea value={returnNotes} onChange={(e) => setReturnNotes(e.target.value)} maxLength={500} rows={2} className="rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand" />
          </label>}
        </section>

        <section aria-label="Récapitulatif du prix" aria-live="polite" aria-busy={!!estimateKey && !estimate} className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-5">
          {!from || !to ? (
            <p className="text-muted">Choisis le départ et l&apos;arrivée dans les suggestions pour voir le prix.</p>
          ) : !estimateKey ? (
            <p className="text-muted">{returnAt !== null && pickupAt.length === 16 ? "Renseigne la date et l’heure du retour pour calculer le prix, ou retire le retour." : "Renseigne la date et l’heure de prise en charge pour calculer le prix."}</p>
          ) : !estimate ? (
            <p className="text-muted" role="status">Actualisation du prix… L’enregistrement est en attente.</p>
          ) : "error" in estimate ? (
            <div className="grid gap-3"><p className="rounded-xl bg-accent-soft px-3 py-2">{estimate.error}</p>
              <button type="button" className="min-h-12 rounded-xl border border-line bg-surface px-4 font-semibold" onClick={() => { setEstimateResult(null); setEstimateRetry((n) => n + 1); }}>Réessayer le calcul</button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <span className="text-sm font-semibold text-muted">{party ? `Prix du groupe${returnAt ? ", aller-retour" : ""}, selon ta grille` : returnAt ? "Prix aller-retour, selon ta grille" : "Prix actualisé selon ta grille"}</span>
                <span className="font-display text-3xl font-bold text-brand">{formatEuros(estimate.totalCents)}</span>
              </div>
              <p className="text-sm text-muted">
                {party && "Par véhicule : "}{(estimate.distanceM / 1000).toFixed(1).replace(".", ",")} km · {Math.round(estimate.durationS / 60)} min
                {estimate.routeSource === "estimation" && " · distance estimée"}
              </p>
              <ul className="mt-1 text-sm">
                {estimate.lines.map((l) => (
                  <li key={l.label} className="flex justify-between">
                    <span>{l.label}</span>
                    <span className="tabular-nums">{formatEuros(l.cents)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {partners.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="partnerId" className="text-sm font-semibold text-muted">Apportée par</label>
            <select id="partnerId" value={partnerId} onChange={(e) => setPartnerId(e.target.value)}
              className="min-h-11 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft">
              <option value="">Aucun partenaire</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({String(p.commissionBp / 100).replace(".", ",")} %)</option>
              ))}
            </select>
          </div>
        )}

        <fieldset className="flex flex-col gap-2">
          <legend className="pb-1 text-sm font-semibold text-muted">Le client</legend>
          {([
            ["confirm", "A déjà dit oui", "La course est confirmée tout de suite."],
            ["quote", "Doit recevoir un devis", "Tu lui envoies un lien ; il accepte en ligne."],
          ] as const).map(([value, label, hint]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={`flex min-h-12 flex-col rounded-xl border px-3 py-2 text-left ${mode === value ? "border-brand bg-brand-soft" : "border-line bg-raised"}`}
            >
              <span className="font-semibold">{label}</span>
              <span className="text-xs text-muted">{hint}</span>
            </button>
          ))}
        </fieldset>

        {mode === "confirm" && !party && (
          <label className="flex flex-col gap-1.5 rounded-2xl border border-line bg-raised p-4">
            <span className="font-semibold">Client régulier : répéter chaque semaine</span>
            <select value={repeat} onChange={(e) => setRepeat(Number(e.target.value))}
              className="min-h-11 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand">
              <option value={0}>Non, une seule course</option>
              {Array.from({ length: 11 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>{returnAt !== null ? `Oui, ${n + 1} allers-retours` : `Oui, ${n + 1} courses`} en tout ({n} semaine{n > 1 ? "s" : ""} de plus)</option>
              ))}
            </select>
            <span className="text-xs text-muted">Même jour, même heure, chaque semaine. Chaque course a son prix figé et sa propre fiche.{returnAt !== null && " L’aller et le retour sont répétés."}</span>
          </label>
        )}

        <FormMessage state={state} />
        {canSave ? (
          <SubmitButton pending="Enregistrement…">{mode === "quote" ? "Enregistrer et préparer le devis" : party ? `Enregistrer les ${party.vehicles * (returnAt !== null ? 2 : 1)} courses` : repeat > 0 ? `Enregistrer les ${(repeat + 1) * (returnAt !== null ? 2 : 1)} courses` : returnAt !== null ? "Enregistrer l’aller-retour" : "Enregistrer la course"}</SubmitButton>
        ) : (
          <button type="button" disabled className="min-h-12 rounded-xl bg-brand px-4 text-base font-bold text-brand-ink opacity-50">
            {mode === "quote" ? "Enregistrer et préparer le devis" : "Enregistrer la course"}
          </button>
        )}
      </form>
    </div>
  );
}
