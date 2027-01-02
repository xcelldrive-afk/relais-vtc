"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { btn } from "@/components/ui";
import type { FormState } from "@/lib/form-state";
import { EXPENSE_LABELS } from "@/lib/drivers/expense-kinds";
import { addExpenseAction } from "./actions";
import { ReceiptInput, UNREADABLE } from "./receipt-picker";

const input = "min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft";

export function ExpenseForm({ today, day }: { today: string; day: string }) {
  const [state, action] = useActionState<FormState, FormData>(addExpenseAction, null);
  const [amount, setAmount] = useState(""), [note, setNote] = useState(""), [category, setCategory] = useState("carburant"), [date, setDate] = useState(day), [monthly, setMonthly] = useState(false);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null), [photoError, setPhotoError] = useState(false);
  const keep = (blob: Blob | null) => setPhoto((old) => { if (old) URL.revokeObjectURL(old.url); return blob && { blob, url: URL.createObjectURL(blob) }; });
  // Identifiant du formulaire : un double envoi ne crée qu'une dépense. Renouvelé seulement après un succès.
  const [id, setId] = useState("");
  const done = useRef<FormState>(null);
  useEffect(() => { setId(crypto.randomUUID()); }, []);
  useEffect(() => {
    if (!state?.info || done.current === state) return;
    done.current = state;
    setAmount(""); setNote(""); setMonthly(false); keep(null); setId(crypto.randomUUID());
  }, [state]);
  return (
    <form {...keepInput} action={(form) => { if (photo) form.set("ticket", photo.blob, "ticket.jpg"); action(form); }} className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
      <input type="hidden" name="id" value={id} />
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1.5"><span className="text-sm font-semibold text-muted">Montant TTC (€)</span>
          <input name="amount" inputMode="decimal" autoComplete="off" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="45,60" className={input} /></label>
        <label className="grid gap-1.5"><span className="text-sm font-semibold text-muted">Date</span>
          <input type="date" name="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} className={input} /></label>
      </div>
      <label className="grid gap-1.5"><span className="text-sm font-semibold text-muted">Catégorie</span>
        <select name="category" value={category} onChange={(e) => setCategory(e.target.value)} className={input}>{Object.entries(EXPENSE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="grid gap-1.5"><span className="text-sm font-semibold text-muted">Note (facultatif)</span>
        <input name="note" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} className={input} /></label>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="monthly" value="oui" checked={monthly} onChange={(e) => setMonthly(e.target.checked)} className="size-5 accent-brand" />Même montant chaque mois</label>
      <div className="flex flex-wrap items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local, pas encore envoyé */}
        {photo && <img src={photo.url} alt="Aperçu du ticket" className="size-16 rounded-xl border border-line bg-white object-cover" />}
        <ReceiptInput label={photo ? "Changer la photo" : "Ajouter la photo du ticket"} onPick={(blob) => { setPhotoError(!blob); if (blob) keep(blob); }} />
        {photo && <button type="button" className={btn.quiet} onClick={() => keep(null)}>Retirer</button>}
      </div>
      {photoError && <FormMessage state={{ error: UNREADABLE }} />}
      <FormMessage state={state} />
      <SubmitButton pending="Ajout…">Ajouter la dépense</SubmitButton>
    </form>
  );
}
