"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { addDocumentAction } from "./actions";

export function DocUpload({ kind, label, hasDoc }: { kind: string; label: string; hasDoc: boolean }) {
  const [state, action] = useActionState(addDocumentAction.bind(null, kind), null);
  const input = "min-h-11 w-full rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand";
  return (
    <form action={action} className="flex flex-col gap-2">
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-semibold text-muted">{hasDoc ? "Envoyer une nouvelle version" : "Fichier"} (PDF ou photo, 4 Mo au plus)</span>
        <input type="file" name="file" accept="application/pdf,image/jpeg,image/png" required aria-label={`${label} : fichier`} className="text-sm" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-semibold text-muted">Fin de validité (si la pièce en a une)</span>
        <input type="date" name="expiresOn" className={input} />
      </label>
      <FormMessage state={state} />
      <SubmitButton pending="Envoi…">Envoyer</SubmitButton>
    </form>
  );
}
