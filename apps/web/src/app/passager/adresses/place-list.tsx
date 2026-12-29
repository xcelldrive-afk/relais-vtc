"use client";

import { useActionState, useRef, useState } from "react";
import { AddressField, type Place } from "@/components/address-field";
import { btn, group } from "@/components/ui";
import type { FormState } from "@/lib/form-state";
import { MAX_SAVED, type SavedKind, type SavedPlace } from "@/lib/saved-places";
import { removePlaceAction, savePlaceAction } from "./actions";

const FIXED = [["home", "Domicile"], ["work", "Travail"]] as const;

function PlaceForm({ kind, onDone, onCancel }: { kind: SavedKind; onDone: (info: string) => void; onCancel: () => void }) {
  const [place, setPlace] = useState<Place | null>(null), [name, setName] = useState("");
  const [state, action, pending] = useActionState(async (prev: FormState, form: FormData) => {
    const next = await savePlaceAction(prev, form);
    if (next?.info) onDone(next.info);
    return next;
  }, null);
  return (
    <form action={action} className="grid gap-4 p-4">
      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="place" value={place ? JSON.stringify(place) : ""} />
      {kind === "other" && <label className="grid gap-1.5"><span className="text-sm font-medium text-muted">Nom</span>
        <input name="name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={30} autoComplete="off" autoFocus placeholder="Maman, École, Salle de sport" className="min-h-12 w-full rounded-xl border border-line bg-raised px-4 text-base" />
        <span className="text-xs text-muted">Pas d’information sur votre santé.</span></label>}
      <AddressField label="Adresse" value={place} onSelect={setPlace} sharedOrigin={null} disabled={pending} />
      {state?.error && <p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm">{state.error}</p>}
      <div className="flex flex-wrap gap-2"><button type="submit" disabled={pending || !place || (kind === "other" && name.trim().length < 2)} className={btn.primary}>{pending ? "Enregistrement…" : "Enregistrer"}</button><button type="button" onClick={onCancel} disabled={pending} className={btn.secondary}>Annuler</button></div>
    </form>
  );
}

export function PlaceList({ places }: { places: SavedPlace[] }) {
  const [open, setOpen] = useState<SavedKind | null>(null), [info, setInfo] = useState("");
  const status = useRef<HTMLParagraphElement>(null);
  const tell = (text: string) => { setInfo(text); requestAnimationFrame(() => status.current?.focus()); };
  const [removed, remove, removing] = useActionState(async (prev: FormState, form: FormData) => {
    const next = await removePlaceAction(prev, form);
    if (next?.info) tell(next.info);
    return next;
  }, null);
  const show = (kind: SavedKind) => { setOpen(kind); setInfo(""); }, done = (text: string) => { setOpen(null); tell(text); };
  const drop = (s: SavedPlace) => <form action={remove}><input type="hidden" name="id" value={s.id} /><button type="submit" disabled={removing} aria-label={`Retirer : ${s.name}`} className={`${btn.quiet} px-2`}>Retirer</button></form>;
  const line = (name: string, label: string | null, actions: React.ReactNode) => (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 px-4 py-3"><div className="min-w-0 flex-1 basis-48"><p className="break-words font-medium">{name}</p><p className="break-words text-sm text-muted">{label ?? "Pas encore enregistré"}</p></div><div className="-mx-2 flex items-center gap-1">{actions}</div></div>
  );
  return (
    <div className="grid gap-5">
      <p ref={status} tabIndex={-1} role="status" style={{ outline: "none" }} className={info ? "rounded-xl bg-brand-soft p-3 text-sm" : "sr-only"}>{info}</p>
      {removed?.error && <p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm">{removed.error}</p>}
      <ul className={`${group} overflow-visible`}>
        {FIXED.map(([kind, name]) => {
          const s = places.find((p) => p.kind === kind);
          return <li key={kind}>{line(name, s?.label ?? null, open === kind ? null : <><button type="button" onClick={() => show(kind)} aria-label={`${s ? "Changer" : "Ajouter"} : ${name}`} className={`${btn.quiet} px-2`}>{s ? "Changer" : "Ajouter"}</button>{s && drop(s)}</>)}{open === kind && <PlaceForm kind={kind} onDone={done} onCancel={() => setOpen(null)} />}</li>;
        })}
        {places.filter((p) => p.kind === "other").map((s) => <li key={s.id}>{line(s.name, s.label, drop(s))}</li>)}
        {open === "other" && <li><PlaceForm kind="other" onDone={done} onCancel={() => setOpen(null)} /></li>}
      </ul>
      {open !== "other" && (places.length < MAX_SAVED ? <button type="button" onClick={() => show("other")} className={btn.secondary}>Ajouter une autre adresse</button> : <p className="text-sm text-muted">Vous avez {MAX_SAVED} adresses, le maximum.</p>)}
    </div>
  );
}
