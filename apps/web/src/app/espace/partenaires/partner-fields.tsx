"use client";

import { Field } from "@/components/form";
import { PARTNER_KINDS } from "@/lib/partner-kinds";

type Values = { name?: string; kind?: string; contactName?: string | null; phone?: string | null; email?: string | null; commission?: string; notes?: string | null };

/** Champs communs à la création et à la modification d'un partenaire. */
export function PartnerFields({ values = {} }: { values?: Values }) {
  return (
    <>
      <Field label="Nom du partenaire" name="name" defaultValue={values.name ?? ""} required hint="Ex. Hôtel du Port, Agence Loire Voyages." />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="kind" className="text-sm font-semibold text-muted">Type</label>
        <select id="kind" name="kind" defaultValue={values.kind ?? "hotel"}
          className="min-h-11 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft">
          {Object.entries(PARTNER_KINDS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Contact" name="contactName" defaultValue={values.contactName ?? ""} hint="Personne à qui tu parles." />
        <Field label="Téléphone" name="phone" type="tel" inputMode="tel" defaultValue={values.phone ?? ""} />
      </div>
      <Field label="E-mail" name="email" type="email" inputMode="email" defaultValue={values.email ?? ""} />
      <Field label="Commission (%)" name="commission" defaultValue={values.commission ?? "10"} required
        hint="Entre 5 et 15 %, calculée sur le prix TTC des courses terminées. Une course déjà réservée garde sa commission." />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="notes" className="text-sm font-semibold text-muted">Notes</label>
        <textarea id="notes" name="notes" defaultValue={values.notes ?? ""} maxLength={1000} rows={2} aria-describedby="notes-aide"
          className="rounded-xl border border-line bg-raised px-3 py-2 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
        <p id="notes-aide" className="text-xs text-muted">Accord passé, mode de règlement… Jamais de donnée de santé (secrétariats médicaux, EHPAD).</p>
      </div>
    </>
  );
}
