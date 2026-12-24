"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { sendFeedbackAction } from "./actions";

const KINDS = [
  ["bug", "Un problème"],
  ["idee", "Une idée"],
  ["question", "Une question"],
] as const;

export function FeedbackForm({ page }: { page: string | null }) {
  const [state, action] = useActionState(sendFeedbackAction, null);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold text-muted">C&apos;est…</legend>
        <div className="grid grid-cols-3 gap-2">
          {KINDS.map(([v, label], i) => (
            <label key={v} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-2 text-sm font-semibold has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
              <input type="radio" name="kind" value={v} defaultChecked={i === 0} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {page && <input type="hidden" name="page" value={page} />}
      {page && <p className="text-xs text-muted">Page concernée : {page}</p>}
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-muted">Explique en quelques mots</span>
        <textarea name="message" required minLength={5} maxLength={2000} rows={5}
          placeholder="Ce que tu faisais, ce qui s'est passé, ce que tu attendais."
          className="rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand" />
      </label>
      <FormMessage state={state} />
      <SubmitButton pending="Envoi…">Envoyer à XCELL</SubmitButton>
    </form>
  );
}
