"use client";
import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { registerBusinessAccess } from "./actions";

export function BusinessAccessForm() {
  const [state, action] = useActionState(registerBusinessAccess, null);
  return <form action={action} className="grid gap-3">
    <FormMessage state={state} />
    <SubmitButton pending="Préparation…">Générer ma référence de rattachement</SubmitButton>
  </form>;
}
