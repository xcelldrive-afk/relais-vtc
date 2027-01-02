"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { eraseClientAction } from "./privacy-actions";

/** Droits du client (RGPD) : copie de ses données, effacement. */
export function PrivacyPanel({ clientId }: { clientId: string }) {
  const [state, action] = useActionState(eraseClientAction.bind(null, clientId), null);
  return (
    <section aria-labelledby="donnees" className="flex flex-col gap-3 rounded-2xl border border-line p-4">
      <h2 id="donnees" className="font-display text-lg font-bold">Données personnelles</h2>
      <p className="text-sm text-muted">Si ce client te demande ses données ou leur effacement, tu dois répondre dans un délai d&apos;un mois. Sans course pendant 3 ans, l&apos;effacement est automatique.</p>
      <a href={`/espace/clients/${clientId}/donnees`} className="flex min-h-11 items-center justify-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold">
        Télécharger ses données (JSON)
      </a>
      <form action={action} className="flex flex-col gap-2">
        <p className="text-sm">
          Effacer : son nom, son téléphone, son e-mail, sa société, tes notes, et les messages des courses sont effacés. Les factures et le détail des courses
          (dates, adresses, prix) sont gardés 10 ans, comme la loi l&apos;impose pour la comptabilité. C&apos;est définitif.
        </p>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" name="confirm" value="oui" className="h-5 w-5 accent-brand" />
          Je confirme l&apos;effacement des données de ce client.
        </label>
        <FormMessage state={state} />
        <SubmitButton pending="Effacement…">Effacer ses données</SubmitButton>
      </form>
    </section>
  );
}
