"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { formatEuros, NO_SHOW_BP, noShowWaitMin, OPTION_LABELS, WAITING_SLICE_CENTS, WAITING_SLICE_MIN, waitingFreeMin, waitLabel, type OptionKind } from "@relais/shared";
import { Field, FormMessage, keepInput, SubmitButton } from "@/components/form";
import { btn } from "@/components/ui";
import { VisitFields } from "@/components/visit-counter";
import type { OrderQuote } from "@/lib/orders/orders";
import { currentOrderQuote, type OrderQuoteSnapshot } from "@/lib/order-quote-state";
import type { PublicRideInput } from "@/lib/public-booking";
import { orderOfferAction, placeOrderAction, type OrderState } from "./order-actions";

/** Coordonnées et options d'une course confirmée tout de suite. Le trajet est déjà choisi. */
export function OrderForm({ ride, quote, contact, onBack }: { ride: Omit<PublicRideInput, "options">; quote: OrderQuote; contact?: { clientName?: string; phone?: string; email?: string }; onBack: () => void }) {
  const requestId = useRef<string | null>(null), heading = useRef<HTMLHeadingElement>(null), priceStatus = useRef<HTMLParagraphElement>(null);
  const [startedAt] = useState(() => String(Date.now()));
  const [chosen, setChosen] = useState<Partial<Record<OptionKind, number>>>({});
  const [revision, setRevision] = useState(0);
  const [updated, setUpdated] = useState<OrderQuoteSnapshot<OrderQuote>>({ key: "{}", revision: 0, quote });
  const key = JSON.stringify(chosen), now = currentOrderQuote(key, revision, updated);
  const [state, submit, sending] = useActionState(async (prev: OrderState, form: FormData): Promise<OrderState> => {
    if (!now || form.get("displayedTotal") !== String(now.totalCents)) return { error: "Attendez que le prix soit calculé avant de confirmer." };
    requestId.current ??= crypto.randomUUID();
    form.set("requestId", requestId.current);
    const next = await placeOrderAction(prev, form);
    if (next?.quote) setUpdated({ key, revision, quote: next.quote });
    return next;
  }, null);
  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    if (currentOrderQuote(key, revision, updated) !== undefined) return;
    let current = true;
    void orderOfferAction({ ...ride, options: JSON.parse(key) as object }).then((o) => { if (current) setUpdated({ key, revision, quote: o.ok ? o.quote : null }); }).catch(() => { if (current) setUpdated({ key, revision, quote: null }); });
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- le trajet ne change pas sur cet écran ; key/revision déclenchent un seul calcul
  }, [key, revision]);
  const travel = /a[ée]roport|\bgare\b|sncf/i.test(ride.pickup.label), offered = Object.entries(quote.options) as [OptionKind, number][];
  return (
    <form action={submit} {...keepInput} aria-busy={sending} className="grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 ref={heading} tabIndex={-1} className="text-2xl">Vos coordonnées</h2>
        <button type="button" disabled={sending} onClick={onBack} className={btn.quiet}>Revenir aux choix</button>
      </div>
      <input type="hidden" name="ride" value={JSON.stringify({ ...ride, options: chosen })} />
      <input type="hidden" name="displayedTotal" value={now?.totalCents ?? ""} />
      <input type="hidden" name="startedAt" value={startedAt} />
      <VisitFields />
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Site web<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <Field label="Nom" name="clientName" autoComplete="name" required maxLength={80} defaultValue={contact?.clientName} disabled={sending} />
      <Field label="Téléphone" name="phone" type="tel" autoComplete="tel" required maxLength={30} defaultValue={contact?.phone} disabled={sending} hint="Pour que votre chauffeur puisse vous joindre." />
      <Field label="E-mail (conseillé)" name="email" type="email" autoComplete="email" maxLength={120} defaultValue={contact?.email} disabled={sending} hint="Vous y recevez la confirmation, puis le nom de votre chauffeur." />
      {travel && <Field label={`Numéro de vol ou de train${ride.returnAt ? " à l’aller" : ""} (facultatif)`} name="travel" maxLength={20} disabled={sending} />}
      {ride.returnAt && /a[ée]roport|\bgare\b|sncf/i.test(ride.dropoff.label) && <Field label="Numéro de vol ou de train au retour (facultatif)" name="returnTravel" maxLength={20} disabled={sending} />}
      {offered.length > 0 && <fieldset disabled={sending} className="grid"><legend className="mb-1 font-medium">Options</legend>
        {offered.map(([k, cents]) => <label key={k} className="flex min-h-12 items-center gap-3 border-t border-hairline"><input type="checkbox" className="size-5 accent-brand" checked={chosen[k] !== undefined} onChange={(e) => { const on = e.target.checked; setChosen((c) => { const n = { ...c }; if (on) n[k] = 1; else delete n[k]; return n; }); setRevision((n) => n + 1); }} /><span className="grow">{OPTION_LABELS[k]}</span><span className="text-muted">{cents === 0 ? "Offert" : formatEuros(cents)}</span></label>)}
      </fieldset>}
      <label className="grid gap-1.5"><span className="text-sm font-medium">Précisions (facultatif)</span><textarea name="message" rows={2} maxLength={440} disabled={sending} placeholder="Point de rendez-vous, bagages volumineux…" className="rounded-xl border border-line bg-raised px-3 py-2 text-base" /></label>
      <section aria-label="Prix" aria-live="polite" aria-busy={now===undefined} className="grid gap-2 border-y border-line py-4">
        <p ref={priceStatus} tabIndex={-1} className="flex items-baseline justify-between gap-3"><span className="font-medium">{ride.returnAt ? "Prix aller-retour TTC" : "Prix TTC"}</span><strong className="font-display text-3xl font-medium tabular-nums">{now ? formatEuros(now.totalCents) : now === null ? "Indisponible" : "Calcul…"}</strong></p>
        {now && <details className="text-sm"><summary className="min-h-11 cursor-pointer content-center font-medium text-brand">Voir le détail du prix</summary><dl className="grid gap-1">{now.lines.map((l, i) => <div key={i} className="flex justify-between gap-2"><dt>{l.label}</dt><dd className="shrink-0 tabular-nums">{formatEuros(l.cents)}</dd></div>)}</dl></details>}
        {now === null && <div className="grid gap-2"><p className="text-sm text-muted">Le prix n’a pas pu être vérifié. Réessayez sans perdre vos coordonnées.</p><button type="button" disabled={sending} className={btn.secondary+" justify-self-start"} onClick={()=>{priceStatus.current?.focus();setRevision(n=>n+1);}}>Recalculer le prix</button></div>}
      </section>
      <FormMessage state={state?.error ? { error: state.error } : null} />
      <p className="text-sm text-muted">Aucun paiement maintenant : vous réglez votre chauffeur. Annulation gratuite jusqu’à 2 heures avant. Attente : {waitingFreeMin(ride.pickup.label)} min gratuites, puis {formatEuros(WAITING_SLICE_CENTS)} par tranche de {WAITING_SLICE_MIN} min entamée. Le chauffeur vous attend {waitLabel(noShowWaitMin(ride.pickup.label))} après l’heure prévue ; ensuite, si vous êtes absent, {NO_SHOW_BP / 100} % du prix {ride.returnAt ? "de ce trajet " : ""}reste dû.{ride.returnAt && ` Au retour, ${waitingFreeMin(ride.dropoff.label)} min gratuites, et il vous attend ${waitLabel(noShowWaitMin(ride.dropoff.label))}. Vous pouvez annuler un seul des deux trajets.`} <Link href="/confidentialite" className="underline">Confidentialité</Link>, <Link href="/cgu" className="underline">conditions</Link>.</p>
      {now ? <SubmitButton pending="Réservation…">Réserver, {formatEuros(now.totalCents)}</SubmitButton> : <button type="button" disabled className={btn.primary}>Réserver</button>}
    </form>
  );
}
