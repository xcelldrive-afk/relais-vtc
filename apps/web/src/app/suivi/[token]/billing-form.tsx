"use client";

import { useActionState } from "react";
import { Field, FormMessage, keepInput, SubmitButton } from "@/components/form";
import type { ClientBilling } from "@/lib/documents/client-billing";
import { saveBillingAction } from "./billing-actions";

export function BillingDetails({ token, value }: { token: string; value: ClientBilling }) {
  const [state, action] = useActionState(saveBillingAction.bind(null, token), null);
  return (
    <details className="border-t border-hairline" open={!!state}>
      <summary className="min-h-14 cursor-pointer content-center font-medium">{value.company ? `Facture au nom de ${value.company}` : "Facture au nom de votre société"}</summary>
      <form action={action} {...keepInput} className="grid gap-4 pb-2">
        <Field label="Société" name="company" maxLength={120} defaultValue={value.company ?? ""} autoComplete="organization" hint="Laissez vide pour une facture à votre nom." />
        <Field label="Adresse de facturation" name="address" maxLength={300} defaultValue={value.address ?? ""} autoComplete="street-address" />
        <Field label="SIREN ou SIRET" name="siret" maxLength={20} inputMode="numeric" defaultValue={value.siret ?? ""} hint="Obligatoire pour une entreprise française." />
        <FormMessage state={state} />
        <SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
      </form>
    </details>
  );
}
