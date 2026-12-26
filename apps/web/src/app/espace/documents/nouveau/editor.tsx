"use client";

import { useActionState, useState } from "react";
import { formatEuros, formatHundredths, freeTotals, lineTotal, parseHundredths, type FreeLine } from "@relais/shared";
import { Field, FormMessage, keepInput, SubmitButton } from "@/components/form";
import { Icon } from "@/components/icons";
import { btn } from "@/components/ui";
import { saveFreeAction } from "./actions";

export type ClientOption = { id: string; name: string; address: string; pro: boolean; siret: string; vat: string };
export type EditorValues = {
  id: string | null; kind: "devis" | "facture"; clientId: string; bookingId: string; clientName: string; clientAddress: string; clientPro: boolean; clientSiret: string; clientVat: string;
  orderRef: string; serviceOn: string; lines: FreeLine[]; validDays: number; dueDays: number; note: string;
};
type Draft = { key: number; label: string; qty: string; unit: string; vat: number };

const box = "min-h-12 w-full rounded-xl border border-line bg-raised px-3 text-base text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft";
const card = "flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4";
const SUGGESTIONS = ["Transfert", "Mise à disposition avec chauffeur", "Attente", "Supplément nuit", "Remise"];
const toDraft = (l: FreeLine, key: number): Draft => ({ key, label: l.label, qty: formatHundredths(l.qty), unit: l.unit === 0 && !l.label ? "" : formatHundredths(l.unit), vat: l.vat });

/** Éditeur d'un devis ou d'une facture : le total se met à jour à chaque frappe, avec le calcul qui sera imprimé. */
export function Editor({ values, clients, franchise }: { values: EditorValues; clients: ClientOption[]; franchise: boolean }) {
  const [state, action] = useActionState(saveFreeAction.bind(null, values.id), null);
  const [client, setClient] = useState({ id: values.clientId, name: values.clientName, address: values.clientAddress, pro: values.clientPro, siret: values.clientSiret, vat: values.clientVat });
  const [rows, setRows] = useState<Draft[]>(() => values.lines.map(toDraft));
  const [next, setNext] = useState(values.lines.length);
  const change = (key: number, part: Partial<Draft>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...part } : r)));
  const add = (label = "") => { setRows((all) => [...all, { key: next, label, qty: "1", unit: "", vat: franchise ? 0 : 1000 }]); setNext((n) => n + 1); };

  // Une saisie illisible part en NaN : le serveur la refuse et le dit.
  const parsed = rows.map((r) => ({ label: r.label.trim(), qty: parseHundredths(r.qty) ?? NaN, unit: parseHundredths(r.unit) ?? NaN, vat: franchise ? 0 : r.vat }));
  const totals = freeTotals(parsed.filter((l) => Number.isFinite(l.qty) && Number.isFinite(l.unit)));
  const quote = values.kind === "devis";

  return (
    <form action={action} {...keepInput} className="flex flex-col gap-5">
      <input type="hidden" name="kind" value={values.kind} />
      <input type="hidden" name="bookingId" value={values.bookingId} />
      <input type="hidden" name="clientId" value={client.id} />
      <input type="hidden" name="clientPro" value={client.pro ? "1" : ""} />
      <input type="hidden" name="lines" value={JSON.stringify(parsed)} />

      <section aria-labelledby="client" className={card}>
        <h2 id="client" className="text-xl">Client</h2>
        {clients.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="known" className="text-sm font-medium">Reprendre un client</label>
            <select id="known" value={client.id} className={box} onChange={(e) => {
              const c = clients.find((x) => x.id === e.target.value);
              setClient(c ?? { ...client, id: "" });
            }}>
              <option value="">Nouveau client</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        )}
        <Field label="Nom ou entreprise" name="clientName" value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} required maxLength={160} />
        <Field label={quote ? "Adresse (facultatif sur un devis)" : "Adresse"} name="clientAddress" value={client.address} onChange={(e) => setClient({ ...client, address: e.target.value })} maxLength={300} hint="Rue, code postal et ville." />
        <label className="flex min-h-12 cursor-pointer items-center gap-3">
          <input type="checkbox" checked={client.pro} onChange={(e) => setClient({ ...client, pro: e.target.checked })} className="size-5 accent-brand" />
          <span className="font-medium">C’est un professionnel</span>
        </label>
        {client.pro && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="SIREN ou SIRET" name="clientSiret" inputMode="numeric" value={client.siret} onChange={(e) => setClient({ ...client, siret: e.target.value })} maxLength={20} />
            <Field label="Numéro de TVA (facultatif)" name="clientVat" value={client.vat} onChange={(e) => setClient({ ...client, vat: e.target.value })} maxLength={20} />
          </div>
        )}
      </section>

      <section aria-labelledby="lignes" className="flex flex-col gap-3">
        <h2 id="lignes" className="text-xl">Prestations</h2>
        {rows.map((r, i) => {
          const l = parsed[i]!;
          return (
            <fieldset key={r.key} className={card}>
              <legend className="sr-only">Ligne {i + 1}</legend>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <label htmlFor={`label-${r.key}`} className="mb-1.5 block text-sm font-medium">Désignation</label>
                  <textarea id={`label-${r.key}`} value={r.label} onChange={(e) => change(r.key, { label: e.target.value })} rows={2} maxLength={300} required className={box + " resize-y py-2.5"} />
                </div>
                {rows.length > 1 && (
                  <button type="button" onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))} aria-label={`Retirer la ligne ${i + 1}`} className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-sunken hover:text-ink">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="size-5"><path d="m6 6 12 12M18 6 6 18" /></svg>
                  </button>
                )}
              </div>
              <div className={`grid gap-3 ${franchise ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"}`}>
                <div>
                  <label htmlFor={`qty-${r.key}`} className="mb-1.5 block text-sm font-medium">Quantité</label>
                  <input id={`qty-${r.key}`} inputMode="decimal" value={r.qty} onChange={(e) => change(r.key, { qty: e.target.value })} required className={box + " tabular-nums"} />
                </div>
                <div>
                  <label htmlFor={`unit-${r.key}`} className="mb-1.5 block text-sm font-medium">Prix {franchise ? "unitaire" : "unitaire TTC"}</label>
                  <input id={`unit-${r.key}`} inputMode="text" placeholder="0,00" value={r.unit} onChange={(e) => change(r.key, { unit: e.target.value })} required className={box + " tabular-nums"} />
                </div>
                {!franchise && (
                  <div className="max-sm:col-span-2">
                    <label htmlFor={`vat-${r.key}`} className="mb-1.5 block text-sm font-medium">TVA</label>
                    <select id={`vat-${r.key}`} value={r.vat} onChange={(e) => change(r.key, { vat: Number(e.target.value) })} className={box}>
                      <option value={1000}>10 % (transport)</option>
                      <option value={2000}>20 %</option>
                      <option value={0}>0 %</option>
                    </select>
                  </div>
                )}
              </div>
              <p className="text-right font-medium tabular-nums">{Number.isFinite(l.qty) && Number.isFinite(l.unit) ? formatEuros(lineTotal(l)) : "Prix à compléter"}</p>
            </fieldset>
          );
        })}
        {rows.length < 30 && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => add()} className={btn.secondary}><Icon name="plus" className="size-5" />Ajouter une ligne</button>
            {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => add(s)} className="min-h-11 rounded-xl bg-sunken px-3 text-sm font-medium hover:bg-brand-soft">{s}</button>)}
          </div>
        )}
        <p className="text-sm text-muted">Pour une remise, mets un prix négatif, par exemple -10.</p>
      </section>

      <details open={!quote || !!values.note || !!values.orderRef || !!values.serviceOn} className="rounded-2xl border border-line bg-raised p-4 open:pb-5">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium">Dates, conditions et note</summary>
        <div className="mt-3 flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={quote ? "Date de la prestation (facultatif)" : "Date de la prestation"} name="serviceOn" type="date" defaultValue={values.serviceOn} />
            {quote && <Field label="Devis valable (en jours)" name="validDays" inputMode="numeric" defaultValue={String(values.validDays)} />}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="dueDays" className="text-sm font-medium">Paiement de la facture</label>
              <select id="dueDays" name="dueDays" defaultValue={values.dueDays} className={box}>
                {[[0, "À réception"], [15, "Sous 15 jours"], [30, "Sous 30 jours"], [45, "Sous 45 jours"], [60, "Sous 60 jours"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <Field label="Bon de commande (facultatif)" name="orderRef" defaultValue={values.orderRef} maxLength={60} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="note" className="text-sm font-medium">Note pour le client (facultatif)</label>
            <textarea id="note" name="note" rows={3} maxLength={1000} defaultValue={values.note} className={box + " resize-y py-2.5"} />
            <p className="text-xs text-muted">Elle est imprimée : aucune information de santé.</p>
          </div>
        </div>
      </details>

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
        <dl className="grid gap-1.5" aria-live="polite">
          {!franchise && <>
            <div className="flex justify-between text-muted"><dt>Total HT</dt><dd className="tabular-nums">{formatEuros(totals.htCents)}</dd></div>
            <div className="flex justify-between text-muted"><dt>TVA</dt><dd className="tabular-nums">{formatEuros(totals.vatCents)}</dd></div>
          </>}
          <div className="flex items-baseline justify-between"><dt className="font-medium">Total {franchise ? "" : "TTC"}</dt><dd className="font-display text-3xl font-medium tabular-nums">{formatEuros(totals.ttcCents)}</dd></div>
        </dl>
        <FormMessage state={state} />
        <SubmitButton pending="Enregistrement…">Enregistrer et vérifier</SubmitButton>
        <p className="text-center text-sm text-muted">Rien n’est envoyé : tu vois d’abord {quote ? "le devis" : "la facture"} en entier.</p>
      </div>
    </form>
  );
}
