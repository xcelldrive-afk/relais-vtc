"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { respondQuote, reviewDraft, saveDraft } from "./actions";

type Center = { id: string; code: string; label: string };
type DraftInput = { id: string; center_id: string; date: string; pickup: string; dropoff: string; passengers: number };
const inputClass = "min-h-12 w-full min-w-0 rounded-xl border border-line bg-sunken px-3 py-2";

export function DraftForm({ org, centers, draft }: { org: string; centers: Center[]; draft?: DraftInput }) {
  const [state, action] = useActionState(saveDraft.bind(null, org, draft?.id ?? null), null);
  const center = centers.some(c => c.id === draft?.center_id) ? draft?.center_id : "";
  return <form action={action} className="grid gap-3">
    <label className="grid gap-1">
      Centre de coûts
      <select className={inputClass} name="center" defaultValue={center} required>
        <option value="" disabled>Choisir un centre actif</option>
        {centers.map(c => <option key={c.id} value={c.id}>{c.code} · {c.label}</option>)}
      </select>
    </label>
    {draft && !center && <p className="text-sm text-muted">Le centre rattaché est archivé. Choisis un centre actif pour modifier ce brouillon.</p>}
    <label className="grid gap-1">
      Départ prévu (heure de Paris)
      <input className={inputClass} name="date" type="datetime-local" step={60} defaultValue={draft?.date} required />
    </label>
    <label className="grid gap-1">
      Adresse de prise en charge
      <input className={inputClass} name="pickup" minLength={3} maxLength={200} defaultValue={draft?.pickup} required />
    </label>
    <label className="grid gap-1">
      Adresse de destination
      <input className={inputClass} name="dropoff" minLength={3} maxLength={200} defaultValue={draft?.dropoff} required />
    </label>
    <label className="grid gap-1">
      Passagers
      <input className={inputClass} name="passengers" type="number" min={1} max={8} defaultValue={draft?.passengers ?? 1} required />
    </label>
    <FormMessage state={state} />
    <SubmitButton pending="Enregistrement…">{draft ? "Enregistrer les modifications" : "Créer le brouillon"}</SubmitButton>
  </form>;
}

const reviewLabels = {
  submit: "Soumettre au référent",
  approve: "Valider en interne",
  return: "Renvoyer pour correction",
  send: "Transmettre à Relais VTC",
};

export function ReviewForm({ org, id, version, transition }: {
  org: string; id: string; version: string; transition: keyof typeof reviewLabels;
}) {
  const [state, action] = useActionState(reviewDraft.bind(null, org, id, version, transition), null);
  return <form action={action} className="grid gap-2">
    {transition === "return" && <label className="grid gap-1">
      Corrections attendues
      <textarea className={inputClass} name="note" minLength={3} maxLength={240} required
        placeholder="Ex. Préciser le terminal de départ" />
    </label>}
    <FormMessage state={state} />
    <SubmitButton pending="Enregistrement…">{reviewLabels[transition]}</SubmitButton>
  </form>;
}

export function QuoteResponseForm({ org,id }: { org: string; id: string }) {
  const [state,action] = useActionState(respondQuote.bind(null,org,id),null);
  return <form action={action} className="mt-3 grid gap-2">
    <fieldset className="grid gap-2">
      <legend className="mb-1 font-bold">Ta réponse au devis</legend>
      <label className="flex min-h-11 items-center gap-2"><input name="response" type="radio" value="proceed" required /> Demander de poursuivre</label>
      <label className="flex min-h-11 items-center gap-2"><input name="response" type="radio" value="decline" required /> Décliner le devis</label>
    </fieldset>
    <p className="text-muted">La réponse est définitive pour ce devis et ne réserve pas de trajet.</p>
    <FormMessage state={state} />
    <SubmitButton pending="Enregistrement…">Confirmer ma réponse</SubmitButton>
  </form>;
}
