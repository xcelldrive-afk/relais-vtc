"use client";

import { PROSPECT_KINDS, PROSPECT_STATUSES } from "@relais/shared";
import { Field } from "@/components/form";

const box = "min-h-11 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand";

export type ProspectDefaults = { name?: string; kind?: string; contactName?: string; phone?: string; email?: string; notes?: string; status?: string };

/** Champs communs au formulaire d'ajout et à la fiche d'un prospect. */
export function ProspectFields({ d = {}, withStatus = false }: { d?: ProspectDefaults; withStatus?: boolean }) {
  return (
    <>
      <Field label="Établissement" name="name" required minLength={2} maxLength={120} defaultValue={d.name} autoComplete="organization" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-muted">Type</span>
          <select name="kind" defaultValue={d.kind ?? "hotel"} className={box}>
            {PROSPECT_KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        {withStatus && (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">Statut</span>
            <select name="status" defaultValue={d.status} className={box}>
              {PROSPECT_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <Field label="Contact (facultatif)" name="contactName" maxLength={120} defaultValue={d.contactName} hint="Par exemple : Mme Martin, responsable de la réception." />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Téléphone (facultatif)" name="phone" type="tel" inputMode="tel" maxLength={30} defaultValue={d.phone} />
        <Field label="E-mail (facultatif)" name="email" type="email" inputMode="email" maxLength={200} defaultValue={d.email} />
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-muted">Notes (facultatif)</span>
        <textarea name="notes" maxLength={1000} rows={2} defaultValue={d.notes} className="rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand" />
      </label>
    </>
  );
}
