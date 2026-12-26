"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { PartnerFields } from "../partner-fields";
import { updatePartnerAction } from "./actions";

type Values = { id: string; name: string; kind: string; contactName: string | null; phone: string | null; email: string | null; commission: string; notes: string | null; active: boolean };

export function PartnerForm({ values }: { values: Values }) {
  const [state, action] = useActionState(updatePartnerAction.bind(null, values.id), null);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <h2 className="font-display text-lg font-bold">Fiche</h2>
      <PartnerFields values={values} />
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="active" defaultChecked={values.active} className="size-5" />
        <span>Partenaire actif <span className="text-sm text-muted">(désactivé, son lien ne rattache plus de course ; l&apos;historique reste)</span></span>
      </label>
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
    </form>
  );
}


export { CopyLink } from "@/components/copy-link";
