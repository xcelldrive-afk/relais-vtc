"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { createPartnerAction } from "./actions";
import { PartnerFields } from "./partner-fields";

export function NewPartnerForm() {
  const [state, action] = useActionState(createPartnerAction, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <PartnerFields />
      <FormMessage state={state} />
      <SubmitButton pending="Création…">Ajouter le partenaire</SubmitButton>
    </form>
  );
}
