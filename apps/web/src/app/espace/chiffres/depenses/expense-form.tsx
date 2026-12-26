"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/form-state";
import { EXPENSE_LABELS } from "@/lib/drivers/expense-kinds";
import { addExpenseAction } from "./actions";

const input = "min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft";

export function ExpenseForm({ today, day }: { today: string; day: string }) {
  const [state, action] = useActionState<FormState, FormData>(addExpenseAction, null);
  const [amount, setAmount] = useState(""), [note, setNote] = useState(""), [category, setCategory] = useState("carburant"), [date, setDate] = useState(day), [monthly, setMonthly] = useState(false);
  // Identifiant du formulaire : un double envoi ne crée qu'une dépense. Renouvelé seulement après un succès.
  const [id, setId] = useState("");
  const done = useRef<FormState>(null);
  useEffect(() => { setId(crypto.randomUUID()); }, []);
  useEffect(() => {
    if (!state?.info || done.current === state) return;
    done.current = state;
    setAmount(""); setNote(""); setMonthly(false); setId(crypto.randomUUID());
  }, [state]);
  return (
    <form action={action} className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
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
      <FormMessage state={state} />
      <SubmitButton pending="Ajout…">Ajouter la dépense</SubmitButton>
    </form>
  );
}
