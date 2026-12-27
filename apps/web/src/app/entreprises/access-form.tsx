"use client";
import { useActionState } from "react";
import { Field, FormMessage, keepInput, SubmitButton } from "@/components/form";
import { requestBusinessAccess } from "./actions";

export function BusinessAccessForm({ company, siret, contact, phone, again = false }: { company?: string; siret?: string; contact: string; phone?: string; again?: boolean }) {
  const [state, action] = useActionState(requestBusinessAccess, null);
  return <form action={action} {...keepInput} className="grid gap-4">
    <Field label="Nom de la société" name="company" autoComplete="organization" required minLength={2} maxLength={100} defaultValue={company} />
    <Field label="SIRET" name="siret" inputMode="numeric" required maxLength={20} defaultValue={siret} hint="14 chiffres, sur votre extrait Kbis ou vos factures." />
    <Field label="Votre prénom et votre nom" name="contact" autoComplete="name" required minLength={2} maxLength={120} defaultValue={contact} />
    <Field label="Votre téléphone professionnel" name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} defaultValue={phone} />
    <FormMessage state={state} />
    <SubmitButton pending="Envoi…">{again ? "Renvoyer ma demande" : "Demander mon accès"}</SubmitButton>
  </form>;
}
