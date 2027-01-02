"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { addCompanyAction } from "./actions";

export function AddCompany() {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(addCompanyAction, null);
  if (!open && !state)
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-xl border border-line bg-raised px-4 font-semibold">
        Ajouter un assisteur
      </button>
    );
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <Field label="Nom" name="name" required minLength={2} maxLength={80} autoComplete="organization" />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Délai de paiement (jours)" name="paymentDays" inputMode="numeric" maxLength={3} defaultValue="45" hint="De 0 à 180." />
        <Field label="Marge XCELL (%)" name="marginPct" inputMode="numeric" maxLength={4} defaultValue="15" hint="De 5 à 20 %." />
      </div>
      <Field label="Frais acceptés (facultatif)" name="acceptedFees" maxLength={300} hint="Par exemple : attente, péages, parking." />
      <Field label="E-mail des missions (facultatif)" name="contactEmail" type="email" maxLength={200} />
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-muted">Notes (grille négociée, plafonds…)</span>
        <textarea name="notes" maxLength={1000} rows={3} className="rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand" />
      </label>
      <FormMessage state={state} />
      <SubmitButton pending="Ajout…">Ajouter</SubmitButton>
    </form>
  );
}
