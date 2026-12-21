"use client";

import { formatEuros } from "@relais/shared";
import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { sendPilotOffer } from "./offer-action";

export function TargetOffer({ reference, driver, company, commission, net }: {
  reference: string; driver: string; company: string; commission: number; net: number;
}) {
  const [state, action] = useActionState(sendPilotOffer, null);
  return (
    <details className="mt-1 rounded-xl border border-line bg-raised px-3 py-1">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Proposer cette course</summary>
      <form action={action} className="grid gap-3 pb-3">
        <input type="hidden" name="reference" value={reference} />
        <input type="hidden" name="driver" value={driver} />
        <input type="hidden" name="commission" value={commission} />
        <input type="hidden" name="net" value={net} />
        <p className="text-sm">Offre interne à <strong>{company}</strong> seul. Net chauffeur estimé : <strong>{formatEuros(net)}</strong>, commission détenteur : {commission / 100} %.</p>
        <p className="text-sm text-muted">Elle expire au bout de 30 min au plus, au minimum une heure avant le départ. Aucun e-mail ni paiement n’est déclenché.</p>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-4" name="ack" required /> J’ai vérifié le chauffeur, le montant et les conditions du trajet.</label>
        <FormMessage state={state} />
        <SubmitButton pending="Envoi…">Envoyer l’offre pilote à {company}</SubmitButton>
      </form>
    </details>
  );
}
