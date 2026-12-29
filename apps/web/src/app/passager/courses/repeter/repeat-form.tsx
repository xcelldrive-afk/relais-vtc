"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { formatEuros, NO_SHOW_BP, noShowWaitMin, WAITING_SLICE_CENTS, WAITING_SLICE_MIN, waitingFreeMin, waitLabel } from "@relais/shared";
import { Stepper } from "@/components/stepper";
import { btn, group } from "@/components/ui";
import type { SeriesRide } from "@/lib/bookings/passenger-series";
import { localDateLabel } from "@/lib/local-date-label";
import { MAX_RIDES, MAX_WEEKS, WEEK_DAYS } from "@/lib/repeat-dates";
import { bookSeriesAction, previewSeriesAction, type SeriesResult } from "./actions";

const STATUS: Record<SeriesRide["status"], string> = { free: "Confirmation immédiate", ask: "Réponse du chauffeur", away: "Chauffeur absent", booked: "Déjà réservée" };
const open = (r: SeriesRide) => r.status === "free" || r.status === "ask";

export function RepeatForm({ reference, pickup, day, time: first }: { reference: string; pickup: string; day: number; time: string }) {
  const [days, setDays] = useState([day]), [weeks, setWeeks] = useState(4), [time, setTime] = useState(first);
  const [rides, setRides] = useState<SeriesRide[] | null>(null), [off, setOff] = useState<string[]>([]), [error, setError] = useState("");
  const [sent, setSent] = useState(false), [working, start] = useTransition(), busy = working || sent, requestId = useRef<{ key: string; id: string } | null>(null), heading = useRef<HTMLHeadingElement>(null);
  const change = () => { setRides(null); setOff([]); setError(""); };
  const chosen = (rides ?? []).filter((r) => open(r) && !off.includes(r.at)), total = chosen.reduce((s, r) => s + r.cents, 0), asks = chosen.filter((r) => r.status === "ask").length;
  const show = () => start(async () => {
    setError("");
    const r = await previewSeriesAction(reference, { days, weeks, time }).catch((): SeriesResult => ({ error: "Connexion perdue. Réessayez." }));
    setError(r.error ?? ""); setOff([]);
    if (r.rides) { setRides(r.rides); requestAnimationFrame(() => heading.current?.focus()); }
  });
  const book = () => start(async () => {
    setError("");
    const list = chosen.map(({ at, cents }) => ({ at, cents })), key = JSON.stringify(list);
    // Même liste renvoyée après une coupure : même identifiant, donc jamais deux fois les mêmes courses.
    if (requestId.current?.key !== key) requestId.current = { key, id: crypto.randomUUID() };
    const r = await bookSeriesAction(reference, requestId.current.id, list).catch((): SeriesResult => ({ error: "Connexion perdue. Renvoyez : aucune course ne sera créée deux fois." }));
    // Page rechargée : la confirmation est en haut, et la liste est à jour.
    if (r.href) { setSent(true); window.location.assign(r.href); return; }
    if (r.error) setError(r.error);
    if (r.rides) setRides(r.rides);
  });
  return (
    <div className="grid gap-6" aria-busy={busy}>
      <fieldset disabled={busy} className="grid gap-2"><legend className="mb-2 font-medium">Quels jours ?</legend>
        <div className="grid grid-cols-7 gap-1.5">{WEEK_DAYS.map(([n, short, long]) => <label key={n} className="relative grid min-h-12 cursor-pointer place-items-center rounded-xl border border-line bg-raised text-sm font-medium has-checked:border-brand has-checked:bg-brand has-checked:text-brand-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"><input type="checkbox" className="absolute inset-0 cursor-pointer opacity-0" aria-label={long} checked={days.includes(n)} onChange={(e) => { const on = e.target.checked; setDays((d) => (on ? [...d, n] : d.filter((x) => x !== n))); change(); }} /><span aria-hidden="true">{short}</span></label>)}</div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid content-start gap-1.5"><span className="text-sm font-medium text-muted">Heure de départ</span><input type="time" value={time} disabled={busy} onChange={(e) => { setTime(e.target.value); change(); }} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base" /></label>
        <Stepper label="Semaines" value={weeks} min={1} max={MAX_WEEKS} onChange={(n) => { setWeeks(n); change(); }} />
      </div>
      {!rides && <button type="button" disabled={busy || !days.length || !time} onClick={show} className={btn.primary}>{busy ? "Calcul…" : "Voir les dates et les prix"}</button>}
      {rides && <section aria-labelledby="dates" className="grid gap-4">
        <h2 id="dates" ref={heading} tabIndex={-1} style={{ outline: "none" }} className="text-xl">Vos dates</h2>
        <ul className={group}>{rides.map((r) => (
          <li key={r.at}><label className={`flex min-h-16 items-center gap-3 px-4 py-2 ${open(r) ? "cursor-pointer" : ""}`}>
            <input type="checkbox" className="size-5 shrink-0 accent-brand" disabled={busy || !open(r)} checked={open(r) && !off.includes(r.at)} onChange={(e) => { const on = e.target.checked; setOff((o) => (on ? o.filter((x) => x !== r.at) : [...o, r.at])); setError(""); }} />
            <span className="min-w-0 flex-1"><span className="block font-medium first-letter:uppercase">{localDateLabel(r.at)}</span><span className="block text-sm text-muted">{STATUS[r.status]}</span></span>
            {open(r) && <span className="shrink-0 font-display font-medium tabular-nums">{formatEuros(r.cents)}</span>}
          </label></li>))}</ul>
        {rides.length === MAX_RIDES && <p className="text-sm text-muted">{MAX_RIDES} courses au plus à la fois. Vous pourrez répéter la dernière pour continuer.</p>}
        <p className="flex items-baseline justify-between gap-3 border-t border-line pt-4" aria-live="polite"><span className="font-medium">Total, {chosen.length} course{chosen.length > 1 ? "s" : ""}</span><strong className="font-display text-3xl font-medium tabular-nums">{formatEuros(total)}</strong></p>
        <p className="text-sm text-muted">{asks > 0 ? `${asks === 1 ? "Une date attend" : `${asks} dates attendent`} la réponse du chauffeur. Les autres sont confirmées dès l’envoi si le créneau est toujours libre. ` : ""}Aucun paiement maintenant : vous réglez chaque course à votre chauffeur. Chaque course s’annule séparément, gratuitement jusqu’à 2 heures avant. Attente : {waitingFreeMin(pickup)} min gratuites, puis {formatEuros(WAITING_SLICE_CENTS)} par tranche de {WAITING_SLICE_MIN} min entamée. Le chauffeur vous attend {waitLabel(noShowWaitMin(pickup))} après l’heure prévue ; ensuite, si vous êtes absent, {NO_SHOW_BP / 100} % du prix de la course reste dû. <Link href="/cgu" className="underline">Conditions</Link></p>
      </section>}
      {error && <p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm">{error}</p>}
      {rides && <button type="button" disabled={busy || chosen.length === 0} onClick={book} className={btn.primary + " min-h-14 text-lg"}>{busy ? "Réservation…" : chosen.length ? `Réserver ${chosen.length} course${chosen.length > 1 ? "s" : ""}, ${formatEuros(total)}` : "Gardez au moins une date"}</button>}
    </div>
  );
}
