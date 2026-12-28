"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form";
import { btn } from "@/components/ui";
import { indexNowAction } from "./actions";

export function IndexNowForm() {
  const [state, action, pending] = useActionState(indexNowAction, null);
  return <form action={action} className="grid justify-items-start gap-3"><FormMessage state={state} /><button type="submit" disabled={pending} className={btn.secondary}>{pending ? "Envoi…" : "Envoyer le plan du site"}</button></form>;
}
