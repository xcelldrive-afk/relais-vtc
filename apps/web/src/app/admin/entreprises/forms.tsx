"use client";
import { useActionState, useState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { createBusinessOrg, decideRequest, updateBusinessMember } from "./actions";

export function BusinessOrgForm() {
  const [state, action] = useActionState(createBusinessOrg, null);
  return <form action={action} className="grid gap-3 rounded-xl border border-line bg-raised p-4">
    <h2 className="text-xl font-bold">Créer une entreprise</h2>
    <Field name="name" label="Nom interne de l’entreprise" required />
    <Field name="reference" label="Référence du référent initial" required hint="Disponible dans l’espace entreprise du compte vérifié." />
    <FormMessage state={state} />
    <SubmitButton pending="Création…">Créer et rattacher le référent</SubmitButton>
  </form>;
}

export function BusinessMemberForm({ orgs }: { orgs: { id: string; name: string }[] }) {
  const [state, action] = useActionState(updateBusinessMember, null);
  return <form action={action} className="grid gap-3 rounded-xl border border-line bg-raised p-4">
    <h2 className="text-xl font-bold">Modifier un accès</h2>
    <label className="grid gap-1 font-semibold">Entreprise
      <select name="org" required defaultValue="" className="min-h-11 rounded-xl border border-line bg-raised px-3">
        <option value="" disabled>Choisir une entreprise</option>
        {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </label>
    <Field name="reference" label="Référence du compte" required />
    <label className="grid gap-1 font-semibold">Accès
      <select name="role" required defaultValue="" className="min-h-11 rounded-xl border border-line bg-raised px-3">
        <option value="" disabled>Choisir un accès</option>
        <option value="booker">Réservant</option>
        <option value="manager">Référent</option>
        <option value="revoke">Retirer le rattachement</option>
      </select>
    </label>
    <label className="flex items-start gap-2"><input type="checkbox" className="mt-1 size-4" name="verify" required /> J’ai vérifié que cette référence appartient bien au compte concerné.</label>
    <FormMessage state={state} />
    <SubmitButton pending="Enregistrement…">Appliquer</SubmitButton>
  </form>;
}

const select = "min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base text-ink";

export function DecideForm({ user, version, company, sameOrg }: { user: string; version: string; company: string; sameOrg: { id: string; name: string } | null }) {
  const [state, action] = useActionState(decideRequest.bind(null, user, version), null);
  const [decision, setDecision] = useState<"approve" | "decline">("approve");
  return <form action={action} className="grid min-w-0 grid-cols-1 gap-4 border-t border-hairline pt-4">
    <fieldset className="flex flex-wrap gap-x-6 gap-y-1"><legend className="sr-only">Décision pour {company}</legend>
      {([["approve", sameOrg ? `Rattacher à ${sameOrg.name}` : "Ouvrir le compte"], ["decline", "Refuser"]] as const).map(([value, label]) => (
        <label key={value} className="flex min-h-11 items-center gap-2"><input type="radio" name="decision" value={value} checked={decision === value} onChange={() => setDecision(value)} className="size-4" />{label}</label>
      ))}
    </fieldset>
    {decision === "approve" ? <>
      {sameOrg && <><input type="hidden" name="org" value={sameOrg.id} />
        <label className="grid gap-1.5 text-sm font-medium text-muted">Son accès
          <select name="role" defaultValue="booker" className={select}><option value="booker">Réservant</option><option value="manager">Référent</option></select>
        </label>
        <p className="-mt-2 text-sm text-muted">Le réservant prépare ses déplacements sans voir les prix. Le référent valide, accepte les prix et voit le relevé.</p></>}
      <label className="flex min-h-11 items-start gap-2"><input type="checkbox" name="verify" required className="mt-1 size-4" /> J’ai vérifié le SIRET et que cette personne travaille bien pour la société.</label>
    </> : <label className="grid gap-1.5 text-sm font-medium text-muted">Motif, lu par la personne
      <textarea name="note" required minLength={3} maxLength={300} rows={2} className="rounded-xl border border-line bg-raised p-3 text-base text-ink" /></label>}
    <FormMessage state={state} />
    <SubmitButton pending="Enregistrement…">{decision === "approve" ? "Ouvrir l’accès" : "Refuser la demande"}</SubmitButton>
  </form>;
}
