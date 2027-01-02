"use client";

import { formatParis } from "@relais/shared";
import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { releaseExpiredPilotOffer } from "./offer-action";

export function ExpiredOffer({ reference, offerId, company, expiresAt }: {
  reference: string; offerId: string; company: string; expiresAt: string;
}) {
  const [state, action] = useActionState(releaseExpiredPilotOffer, null);
  return (
    <form action={action} className="grid gap-3 rounded-xl bg-accent-soft p-4">
      <input type="hidden" name="reference" value={reference} />
      <input type="hidden" name="offerId" value={offerId} />
      <p><strong>Offre expirée.</strong> L’offre adressée à {company} a expiré le {formatParis(new Date(expiresAt))}.</p>
      <p className="text-sm">Clôture-la pour revenir à la présélection. Aucun chauffeur ne sera contacté à cette étape.</p>
      <FormMessage state={state} />
      <SubmitButton pending="Clôture…">Clôturer l’offre expirée</SubmitButton>
    </form>
  );
}
