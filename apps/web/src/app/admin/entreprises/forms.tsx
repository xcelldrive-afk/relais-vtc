"use client";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { createBusinessOrg, updateBusinessMember } from "./actions";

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
