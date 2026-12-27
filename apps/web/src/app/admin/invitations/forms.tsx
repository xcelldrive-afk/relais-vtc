"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { btn } from "@/components/ui";
import { createInviteAction, revokeInviteAction } from "./actions";

export function CreateInvite() {
  const [state, action] = useActionState(createInviteAction, null);
  return (
    <form action={action} className="grid gap-4 rounded-2xl border border-line bg-raised p-5">
      <Field label="Nom du lien (facultatif)" name="label" maxLength={60} hint="Pour toi seul. Exemple : Testeurs Nantes." />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Places" name="places" inputMode="numeric" maxLength={3} defaultValue="5" required />
        <label className="flex flex-col gap-1.5"><span className="text-sm font-medium text-muted">Valable</span>
          <select name="jours" defaultValue="14" className="min-h-12 w-full rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft">
            <option value="7">7 jours</option><option value="14">14 jours</option><option value="30">30 jours</option>
          </select></label>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Création…">Créer un lien</SubmitButton>
    </form>
  );
}

export function RevokeInvite({ id }: { id: string }) {
  const [state, action, pending] = useActionState(revokeInviteAction.bind(null, id), null);
  return (
    <details>
      <summary className="min-h-11 w-fit cursor-pointer content-center text-sm font-medium text-muted">Couper ce lien</summary>
      <form action={action} className="grid gap-3 pt-1">
        <p className="text-sm">Plus personne ne pourra s&apos;inscrire avec. Les comptes déjà créés restent.</p>
        <FormMessage state={state} />
        <button type="submit" disabled={pending} className={btn.secondary}>Couper le lien</button>
      </form>
    </details>
  );
}
