"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { FormMessage } from "@/components/form";
import { btn } from "@/components/ui";
import { documentAction } from "./actions";

type What = "issue" | "delete" | "invoice" | "credit" | "paid" | "unpaid";
function Send({ what, tone, children }: { what: What; tone: keyof typeof btn; children: ReactNode }) {
  const { pending } = useFormStatus();
  return <button type="submit" name="action" value={what} disabled={pending} className={btn[tone]}>{pending ? "Un instant…" : children}</button>;
}

export function DocumentButton({ id, what, tone = "primary", children }: { id: string; what: What; tone?: keyof typeof btn; children: ReactNode }) {
  const [state, action] = useActionState(documentAction.bind(null, id), null);
  return <form action={action} className="grid gap-2"><Send what={what} tone={tone}>{children}</Send><FormMessage state={state} /></form>;
}

export function MarkPaid({ id, today, from }: { id: string; today: string; from: string }) {
  const [state, action] = useActionState(documentAction.bind(null, id), null);
  return (
    <form action={action} className="grid gap-2">
      <label htmlFor="on" className="text-sm font-medium">Payée le</label>
      <div className="flex gap-2">
        <input id="on" name="on" type="date" defaultValue={today} min={from} max={today} required className="min-h-12 min-w-0 flex-1 rounded-xl border border-line bg-raised px-3 text-base" />
        <Send what="paid" tone="primary">Marquer payée</Send>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
