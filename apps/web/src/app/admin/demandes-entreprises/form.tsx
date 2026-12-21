"use client";
import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { seeRequest } from "./actions";

export function SeenForm({ org,id }: { org: string; id: string }) {
  const [state,action] = useActionState(seeRequest.bind(null,org,id),null);
  return <form action={action} className="grid gap-2">
    <FormMessage state={state} />
    <SubmitButton pending="Enregistrement…">Marquer comme vue</SubmitButton>
  </form>;
}
