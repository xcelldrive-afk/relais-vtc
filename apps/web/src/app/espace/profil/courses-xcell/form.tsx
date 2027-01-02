"use client";

import { useActionState } from "react";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { saveXcellRidesAction } from "./actions";

export function XcellRidesForm({ on }: { on: boolean }) {
  const [state, action] = useActionState(saveXcellRidesAction, null);
  return <form action={action} {...keepInput} className="grid gap-4">
    <label className="flex min-h-16 items-center gap-4 rounded-xl border border-line bg-raised px-4"><input type="checkbox" name="on" value="oui" defaultChecked={on} className="size-6 accent-brand" /><span className="font-medium">Me proposer les courses XCELL près de chez moi</span></label>
    <FormMessage state={state} /><SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton></form>;
}
