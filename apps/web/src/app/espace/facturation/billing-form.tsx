"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage, keepInput, SubmitButton } from "@/components/form";
import type { Billing } from "@/lib/drivers/billing";
import { saveBillingAction } from "./actions";

/** Formulaire des informations de facturation (tutoiement, champs larges). `vehicle` : faux quand le véhicule se règle dans « Mes véhicules ». */
export function BillingForm({ values, vehicle }: { values: Billing; vehicle: boolean }) {
  const [state, action] = useActionState(saveBillingAction, null);
  const [regime, setRegime] = useState(values.vatRegime ?? "");
  return (
    <form {...keepInput} action={action} className="flex flex-col gap-5">
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
        <h2 className="font-display text-lg font-bold">Entreprise</h2>
        <Field label="Adresse de l'entreprise" name="address" defaultValue={values.address ?? ""} autoComplete="street-address" required hint="Rue, code postal et ville, comme sur ton Kbis ou ton avis de situation." />
        <Field label="SIRET" name="siret" defaultValue={values.siret ?? ""} inputMode="numeric" hint="14 chiffres." />
        <Field label="Numéro d'inscription au registre VTC" name="vtcRegistry" defaultValue={values.vtcRegistry ?? ""} hint="Obligatoire sur le bon de commande. Il figure sur ton attestation d'inscription (ex. EVTC…)." />
      </section>

      <fieldset className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
        <legend className="float-left mb-2 font-display text-lg font-bold">TVA</legend>
        {([
          ["franchise", "Je ne facture pas la TVA", "Franchise en base : « TVA non applicable, art. 293 B du CGI » sur tes factures."],
          ["assujetti", "Je facture la TVA", "10 % sur le transport de personnes. Ton numéro de TVA est obligatoire."],
        ] as const).map(([value, label, hint]) => (
          <label key={value} className={`flex min-h-12 cursor-pointer gap-3 rounded-xl border px-3 py-2 ${regime === value ? "border-brand bg-brand-soft" : "border-line"}`}>
            <input type="radio" name="vatRegime" value={value} checked={regime === value} onChange={() => setRegime(value)} className="mt-1" />
            <span className="flex flex-col">
              <span className="font-semibold">{label}</span>
              <span className="text-xs text-muted">{hint}</span>
            </span>
          </label>
        ))}
        {regime === "assujetti" && <Field label="Numéro de TVA intracommunautaire" name="vatNumber" defaultValue={values.vatNumber ?? ""} hint="FR suivi de 11 caractères." />}
        <p className="text-xs text-muted">Ton comptable confirme ton régime. Une facture déjà émise garde son taux.</p>
      </fieldset>

      {vehicle && <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
        <h2 className="font-display text-lg font-bold">Véhicule</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Marque" name="make" defaultValue={values.make ?? ""} />
          <Field label="Modèle" name="model" defaultValue={values.model ?? ""} />
        </div>
        <Field label="Immatriculation" name="plate" defaultValue={values.plate ?? ""} hint="Elle figure sur ton bon de commande (contrôle routier)." />
      </section>}

      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
    </form>
  );
}
