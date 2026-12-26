"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { saveWhatsAppChoiceAction } from "./actions";

export function WhatsAppPreferenceForm({ optedIn }: { optedIn: boolean }) {
  const [state, action] = useActionState(saveWhatsAppChoiceAction, null);
  return (
    <form action={action} className="grid gap-4 rounded-2xl border border-line bg-raised p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold">WhatsApp Business</h2>
        <span className="rounded-full bg-sunken px-3 py-1 text-xs font-semibold text-muted">Non connecté</span>
      </div>
      <p className="text-sm text-muted">Option facultative. Ton assistant de réservation dans Relais VTC ne dépend pas de WhatsApp.</p>
      <p className="rounded-xl bg-brand-soft p-3 text-sm">{optedIn ? "Tu as demandé à connecter ton compte. Une vérification officielle sera nécessaire avant tout message." : "Aucune connexion ni réponse automatique sur WhatsApp."}</p>
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-semibold">Ton choix</legend>
        <label className="flex min-h-12 items-center gap-3 rounded-xl border border-line p-3">
          <input type="radio" name="choice" value="disconnect" defaultChecked={!optedIn} required className="size-5 accent-brand" />
          <span>Ne pas connecter WhatsApp</span>
        </label>
        <label className="flex min-h-12 items-center gap-3 rounded-xl border border-line p-3">
          <input type="radio" name="choice" value="connect" defaultChecked={optedIn} required className="size-5 accent-brand" />
          <span>Je souhaite connecter mon compte WhatsApp Business</span>
        </label>
      </fieldset>
      <p className="text-xs text-muted">Tu peux retirer ce choix à tout moment. Aucun accès aux conversations ni envoi de message n’est activé par ce réglage.</p>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer mon choix</SubmitButton>
    </form>
  );
}
