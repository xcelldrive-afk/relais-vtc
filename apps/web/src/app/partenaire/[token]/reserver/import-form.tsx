"use client";

import { formatEuros } from "@relais/shared";
import { useEffect, useMemo, useState } from "react";
import { btn } from "@/components/ui";
import { decodeAddressResponse } from "@/lib/address-consent";
import type { Place } from "@/lib/address-search";
import { MAX_ARRIVALS, parseArrivals, placeKey, placesOf, TEMPLATE, type Arrival } from "@/lib/arrivals";
import { localDateLabel } from "@/lib/local-date-label";
import { bookArrivalAction, quoteArrivalsAction, type RowQuote, type RowResult } from "./actions";

type Found = { query: string; places: Place[]; error: string };
type Item = { row: Arrival; quote: RowQuote; requestId: string; result: RowResult | null };
const bad = (q: RowQuote | RowResult | null): q is { error: string } => !!q && "error" in q;
const booked = (r: RowResult | null): r is { reference: string; tracking: string | null } => !!r && "reference" in r;

async function search(q: string, signal: AbortSignal): Promise<Found> {
  try {
    const res = await fetch("/api/adresses", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q, ignOnly: true }), signal });
    const r = decodeAddressResponse(await res.json(), false), places = r.places.filter((p): p is Place => "lat" in p);
    return { query: q, places, error: r.error ?? (places.length ? "" : "Introuvable. Ajoutez la rue ou la ville.") };
  } catch { return { query: q, places: [], error: "La recherche ne répond pas." }; }
}

/** Un lieu du tableau : texte corrigeable, puis adresse choisie par le partenaire. */
function PlaceRow({ text, count, value, onChange }: { text: string; count: number; value: Place | undefined; onChange: (p: Place | undefined) => void }) {
  const [query, setQuery] = useState(text), [draft, setDraft] = useState(text), [found, setFound] = useState<Found | null>(null);
  useEffect(() => { const c = new AbortController(); void search(query, c.signal).then((f) => { if (!c.signal.aborted) setFound(f); }); return () => c.abort(); }, [query]);
  const ready = found?.query === query ? found : null, id = `lieu-${placeKey(text).replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <li className="grid gap-2 border-b border-hairline py-4 last:border-0">
      <p className="break-words font-medium">{text} <span className="font-normal text-muted">{count > 1 ? `${count} fois` : ""}</span></p>
      {ready && ready.places.length > 0 && <><label htmlFor={id} className="sr-only">Adresse exacte pour {text}</label>
        <select id={id} value={value ? value.label : ""} onChange={(e) => onChange(ready.places.find((p) => p.label === e.target.value))} className={`min-h-12 w-full min-w-0 rounded-xl border bg-raised px-3 ${value ? "border-brand" : "border-line"}`}>
          <option value="">Choisissez l’adresse exacte</option>{ready.places.map((p) => <option key={p.label} value={p.label}>{p.label}</option>)}
        </select></>}
      {!ready && <p className="text-sm text-muted">Recherche…</p>}
      {ready?.error && <p role="alert" className="text-sm">{ready.error}</p>}
      {ready && !value && <form onSubmit={(e) => { e.preventDefault(); if (draft.trim().length >= 3) setQuery(draft.trim()); }} className="grid grid-cols-[1fr_auto] gap-2">
        <input aria-label={`Chercher autrement : ${text}`} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200} className="min-h-11 min-w-0 rounded-xl border border-line bg-raised px-3 text-base" />
        <button type="submit" className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">Chercher</button></form>}
    </li>
  );
}

export function ArrivalsImport({ token, company }: { token: string; company: string }) {
  const [text, setText] = useState(""), [rows, setRows] = useState<Arrival[]>([]), [error, setError] = useState(""), [startedAt] = useState(() => String(Date.now()));
  const [places, setPlaces] = useState<Record<string, Place | undefined>>({}), [items, setItems] = useState<Item[] | null>(null), [busy, setBusy] = useState(""), [told, setTold] = useState(false);
  const ok = useMemo(() => rows.filter((r) => r.errors.length === 0), [rows]), wrong = rows.filter((r) => r.errors.length > 0), wanted = useMemo(() => placesOf(ok), [ok]);
  const chosen = wanted.filter((p) => places[p.key]).length;

  function read(source: string) {
    const r = parseArrivals(source, new Date());
    setText(source); setRows(r.rows); setError(r.error); setItems(null); setTold(false);
  }
  const ride = (r: Arrival) => { const spot = (t: string) => { const p = places[placeKey(t)]!; return { label: p.label, lon: p.lon, lat: p.lat }; }; return { pickup: spot(r.from), dropoff: spot(r.to), pickupAt: r.pickupAt, passengers: r.passengers, luggage: r.luggage }; };

  async function prices() {
    setBusy("Calcul des prix…"); setError("");
    try {
      const r = await quoteArrivalsAction(token, ok.map(ride));
      if ("error" in r) setError(r.error); else setItems(ok.map((row, i) => ({ row, quote: r.quotes[i]!, requestId: crypto.randomUUID(), result: null })));
    } catch { setError("Le calcul n’a pas abouti. Réessayez."); } finally { setBusy(""); }
  }
  async function send() {
    if (!items) return;
    let list = items;
    const todo = list.flatMap((it, i) => (!bad(it.quote) && !booked(it.result) && !(bad(it.result) && !("retry" in it.result)) ? [i] : []));
    for (const [n, i] of todo.entries()) {
      setBusy(`Envoi ${n + 1} sur ${todo.length}…`);
      const it = list[i]!, q = it.quote as Exclude<RowQuote, { error: string }>;
      let result: RowResult;
      try { result = await bookArrivalAction(token, { ...ride(it.row), clientName: it.row.name, phone: it.row.phone, email: it.row.email, message: it.row.message, requestId: it.requestId, displayedQuote: { totalCents: q.totalCents, routeSource: q.routeSource }, startedAt }); }
      catch { result = { error: "Connexion perdue. Réessayez : la course ne sera pas créée deux fois.", retry: true }; }
      // Prix changé depuis l'affichage : montré, et envoyé seulement après un nouvel accord.
      list = list.map((x, k) => (k !== i ? x : "totalCents" in result ? { ...x, quote: { totalCents: result.totalCents, routeSource: result.routeSource, instant: false }, requestId: crypto.randomUUID(), result: { error: "Le prix a changé. Vérifiez-le, puis renvoyez.", retry: true } } : { ...x, result }));
      setItems(list);
    }
    setBusy("");
  }

  const priced = items?.filter((i) => !bad(i.quote)) ?? [], done = items?.filter((i) => booked(i.result)) ?? [];
  const left = priced.filter((i) => !booked(i.result) && !(bad(i.result) && !("retry" in i.result))), total = left.reduce((s, i) => s + (i.quote as { totalCents: number }).totalCents, 0);
  const links = done.flatMap((i) => (booked(i.result) && i.result.tracking ? [`${i.row.name}, ${localDateLabel(i.row.pickupAt)} : ${window.location.origin}/suivi/${i.result.tracking}`] : [])).join("\n");
  const card = "grid min-w-0 gap-4 rounded-2xl border border-line bg-raised p-5";

  if (items) return (
    <div className="grid min-w-0 gap-6">
      <section aria-labelledby="prix" className={card}>
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="prix" className="text-xl">{done.length ? `${done.length} course${done.length > 1 ? "s" : ""} envoyée${done.length > 1 ? "s" : ""}` : "Vérifiez les prix"}</h2>{left.length > 0 && <p className="font-display text-2xl font-medium tabular-nums">{formatEuros(total)}</p>}</div>
        <ul className="grid">{items.map((it) => { const e = bad(it.quote) ? it.quote.error : bad(it.result) ? it.result.error : ""; return (
          <li key={it.row.line} className="flex items-start justify-between gap-3 border-t border-hairline py-3">
            <div className="min-w-0"><p className="font-medium first-letter:uppercase">{localDateLabel(it.row.pickupAt)}</p><p className="break-words">{it.row.name}, {it.row.passengers} passager{it.row.passengers > 1 ? "s" : ""}</p><p className="break-words text-sm text-muted">{places[placeKey(it.row.from)]?.label} vers {places[placeKey(it.row.to)]?.label}</p>
              {booked(it.result) && <p className="mt-1 text-sm font-semibold text-brand">Envoyée, {it.result.reference}</p>}{e && <p role="alert" className="mt-1 rounded-lg bg-accent-soft px-2 py-1 text-sm">{e}</p>}</div>
            {!bad(it.quote) && <p className="shrink-0 font-display text-lg tabular-nums">{formatEuros(it.quote.totalCents)}</p>}
          </li>); })}</ul>
        {left.length > 0 && <>
          <label className="flex min-h-12 items-start gap-3"><input type="checkbox" checked={told} onChange={(e) => setTold(e.target.checked)} className="mt-1 size-5 shrink-0 accent-brand" />Mes clients savent que {company} reçoit leur nom, leur téléphone et leur trajet.</label>
          <button type="button" disabled={!told || !!busy} onClick={() => void send()} className={btn.primary}>{busy || `Envoyer ${left.length} course${left.length > 1 ? "s" : ""}`}</button>
          <p className="text-sm text-muted">{company} confirme chaque course. S’il est libre, elle est confirmée dès l’envoi. Aucun paiement maintenant.</p>
        </>}
        <p role="status" className="sr-only">{busy}</p>
      </section>
      {links && !busy && <section aria-labelledby="liens" className={card}><h2 id="liens" className="text-xl">Liens de suivi</h2><p className="text-sm text-muted">Un lien par client, à lui envoyer : il voit sa course et son chauffeur.</p>
        <textarea readOnly aria-label="Liens de suivi" rows={Math.min(8, done.length + 1)} value={links} className="w-full rounded-xl border border-line bg-surface p-3 text-sm" />
        <button type="button" onClick={() => void navigator.clipboard?.writeText(links).catch(() => {})} className={btn.secondary}>Copier les liens</button></section>}
      <button type="button" disabled={!!busy} onClick={() => { setItems(null); setTold(false); if (done.length) { setRows([]); setText(""); setPlaces({}); } }} className={btn.quiet}>{done.length ? "Nouveau tableau" : "Modifier le tableau"}</button>
    </div>
  );
  return (
    <div className="grid min-w-0 gap-6">
      <section aria-labelledby="tableau" className={card}>
        <h2 id="tableau" className="text-xl">Votre tableau</h2>
        <p className="text-muted">Copiez les cellules depuis Excel ou Google Sheets, avec la ligne de titres, et collez-les ici. {MAX_ARRIVALS} arrivées au plus.</p>
        <label htmlFor="collage" className="sr-only">Tableau des arrivées</label>
        <textarea id="collage" rows={6} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} placeholder={"Date  Heure  Départ  Arrivée  Nom  Téléphone"} className="w-full resize-y overflow-x-auto whitespace-pre rounded-xl border border-line bg-raised p-3 text-base" />
        <button type="button" disabled={!text.trim()} onClick={() => read(text)} className={btn.primary}>Lire le tableau</button>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className={`${btn.secondary} cursor-pointer focus-within:outline-3 focus-within:outline-brand`}>Fichier CSV<input type="file" accept=".csv,.txt,text/csv,text/plain" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; if (f.size > 200_000) setError("Fichier trop lourd."); else void f.text().then(read, () => setError("Fichier illisible.")); }} /></label>
          <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(`\ufeff${TEMPLATE}`)}`} download="modele-arrivees.csv" className={btn.secondary}>Télécharger le modèle</a>
        </div>
        {error && <p role="alert" className="rounded-xl bg-accent-soft p-3">{error}</p>}
      </section>
      {wrong.length > 0 && <section aria-labelledby="erreurs" className="grid gap-2 rounded-2xl bg-accent-soft p-5"><h2 id="erreurs" className="text-xl">{wrong.length} ligne{wrong.length > 1 ? "s" : ""} à corriger</h2><ul className="grid gap-1">{wrong.map((r) => <li key={r.line}>Ligne {r.line}{r.name ? `, ${r.name}` : ""} : {r.errors.join(", ")}.</li>)}</ul><p className="text-sm">Corrigez le tableau et relisez-le, ou continuez sans {wrong.length > 1 ? "elles" : "elle"}.</p></section>}
      {ok.length > 0 && <section aria-labelledby="lieux" className={card}>
        <div><h2 id="lieux" className="text-xl">Vérifiez les adresses</h2><p className="mt-1 text-muted">{ok.length} arrivée{ok.length > 1 ? "s" : ""} lue{ok.length > 1 ? "s" : ""}. {chosen} lieu{chosen > 1 ? "x" : ""} sur {wanted.length} vérifié{chosen > 1 ? "s" : ""}.</p></div>
        <ul className="grid">{wanted.map((p) => <PlaceRow key={p.key} text={p.text} count={p.count} value={places[p.key]} onChange={(v) => setPlaces((all) => ({ ...all, [p.key]: v }))} />)}</ul>
        <button type="button" disabled={chosen < wanted.length || !!busy} onClick={() => void prices()} className={btn.primary}>{busy || "Voir les prix"}</button>
      </section>}
    </div>
  );
}
