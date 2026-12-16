"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { completeProfileAction } from "./actions";

export function ProfileForm() {
  const [state, action] = useActionState(completeProfileAction, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Nom de ta société" name="companyName" autoComplete="organization" required minLength={2} maxLength={80} hint="Il donne ton lien public, par exemple relais-vtc.fr/goloire-cab." />
      <Field label="Ville" name="city" autoComplete="address-level2" required minLength={2} maxLength={60} />
      <Field label="Téléphone (facultatif)" name="phone" type="tel" inputMode="tel" autoComplete="tel" />
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Terminer mon inscription</SubmitButton>
    </form>
  );
}
