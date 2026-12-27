"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { btn } from "@/components/ui";
import { CLIENT_ISSUE_LABELS, type IssueKind } from "@/lib/rides/issue-kinds";
import { stepIssueAction, writeIssueAction } from "./issue-actions";

const box = "w-full rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft";

/** Premier message : motif à choisir. Ensuite, simple réponse dans l'échange. */
export function IssueForm({ token, kinds, version }: { token: string; kinds: readonly IssueKind[] | null; version: number }) {
  const [state, action] = useActionState(writeIssueAction.bind(null, token), null);
  return (
    <form action={action} className="grid gap-4">
      {kinds && (
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-semibold text-muted">De quoi s&apos;agit-il ?</legend>
          {kinds.map((k) => (
            <label key={k} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 has-checked:border-brand has-checked:bg-brand-soft">
              <input type="radio" name="kind" value={k} required className="size-5 accent-brand" />{CLIENT_ISSUE_LABELS[k]}
            </label>
          ))}
        </fieldset>
      )}
      <label className="grid gap-1.5">
        <span className="text-sm font-semibold text-muted">Votre message</span>
        <textarea key={version} name="message" rows={4} required minLength={2} maxLength={1000} className={box} />
      </label>
      <p className="text-sm text-muted">N&apos;écrivez ni numéro de carte, ni information de santé.</p>
      <FormMessage state={state} />
      <SubmitButton pending="Envoi…">{kinds ? "Envoyer à mon chauffeur" : "Envoyer"}</SubmitButton>
    </form>
  );
}

export function IssueSteps({ token, canEscalate, canResolve }: { token: string; canEscalate: boolean; canResolve: boolean }) {
  const [state, action] = useActionState(stepIssueAction.bind(null, token), null);
  if (!canEscalate && !canResolve) return null;
  return (
    <form action={action} className="grid gap-3 border-t border-hairline pt-4">
      <div className="grid gap-2 sm:grid-cols-2">
        {canResolve && <button type="submit" name="step" value="resolved" className={btn.secondary}>C&apos;est réglé</button>}
        {canEscalate && <button type="submit" name="step" value="escalate" className={btn.secondary}>Demander l&apos;aide de Relais VTC</button>}
      </div>
      {canEscalate && <p className="text-sm text-muted">Relais VTC lira votre échange et vous répondra ici.</p>}
      <FormMessage state={state} />
    </form>
  );
}
