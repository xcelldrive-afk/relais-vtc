"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import type { ClientDetail } from "@/lib/clients";
import { updateClientAction } from "./actions";

export function ClientForm({ client }: { client: ClientDetail }) {
  const [state, action] = useActionState(updateClientAction.bind(null, client.id), null);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <h2 className="font-display text-lg font-bold">Coordonnées</h2>
      <Field label="Nom" name="fullName" defaultValue={client.fullName} required autoComplete="off" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Téléphone" name="phone" type="tel" inputMode="tel" defaultValue={client.phone ?? ""} autoComplete="off" />
        <Field label="E-mail" name="email" type="email" inputMode="email" defaultValue={client.email ?? ""} autoComplete="off" />
      </div>
      <Field label="Société" name="company" defaultValue={client.company ?? ""} hint="Pour un client professionnel. Avec l’adresse, tes factures sont à son nom." />
      <Field label="Adresse de facturation" name="billingAddress" defaultValue={client.billingAddress ?? ""} maxLength={300} autoComplete="off" />
      <Field label="SIREN ou SIRET du client" name="billingSiret" defaultValue={client.billingSiret ?? ""} inputMode="numeric" maxLength={20} autoComplete="off" hint="Obligatoire sur la facture d’une entreprise française." />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="notes" className="text-sm font-semibold text-muted">Notes</label>
        <textarea id="notes" name="notes" defaultValue={client.notes ?? ""} maxLength={1000} rows={3} aria-describedby="notes-aide"
          className="rounded-xl border border-line bg-raised px-3 py-2 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
        <p id="notes-aide" className="text-xs text-muted">Habitudes utiles (adresse fréquente, siège enfant…). Jamais de donnée de santé.</p>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
    </form>
  );
}
