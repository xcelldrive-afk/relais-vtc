"use client";

import { useActionState } from "react";
import { Field, FormMessage, keepInput, SubmitButton } from "@/components/form";
import type { ComplianceField } from "@/lib/drivers/compliance";
import { saveComplianceAction } from "./actions";

export function ComplianceForm({ fields, course }: { fields: ComplianceField[]; course: string }) {
  const [state, action] = useActionState(saveComplianceAction, null);
  return (
    <form {...keepInput} action={action} className="grid gap-5">
      <input type="hidden" name="course" value={course} />
      {fields.includes("vtcRegistry") && <Field label="Numéro d’inscription au registre VTC" name="vtcRegistry" required maxLength={40} autoComplete="off" hint="Il est sur ton attestation d’inscription." />}
      {fields.includes("siret") && <Field label="SIRET" name="siret" required maxLength={20} inputMode="numeric" autoComplete="off" hint="14 chiffres." />}
      {fields.includes("address") && <Field label="Adresse de ta société" name="address" required maxLength={300} autoComplete="street-address" hint="Rue, code postal et ville." />}
      {fields.includes("phone") && <Field label="Téléphone" name="phone" type="tel" required maxLength={20} autoComplete="tel" />}
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
    </form>
  );
}
