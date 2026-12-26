"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { IssueThread } from "@/components/issue-thread";
import { ISSUE_LABELS } from "@/lib/rides/issue-kinds";
import type { DriverIssue } from "@/lib/rides/issues";
import { answerIssueAction } from "./issue-actions";

export function DriverIssuePanel({ bookingId, issue }: { bookingId: string; issue: DriverIssue }) {
  const [state, action] = useActionState(answerIssueAction.bind(null, bookingId), null);
  const waiting = issue.status === "open";
  return (
    <section id="probleme" aria-labelledby="probleme-titre" className={`grid scroll-mt-24 gap-4 rounded-2xl border bg-raised p-5 sm:p-6 ${waiting ? "border-accent" : "border-line"}`}>
      <div>
        <h2 id="probleme-titre" className="text-xl">{ISSUE_LABELS[issue.kind]}</h2>
        <p className="text-sm text-muted">{waiting ? "Le client attend ta réponse." : issue.status === "answered" ? "Tu as répondu. Le client peut fermer le dossier ou t’écrire de nouveau." : "Dossier réglé."}{issue.escalated && issue.status !== "resolved" && " Le client a demandé l’aide de Relais VTC : XCELL lit cet échange."}</p>
      </div>
      <IssueThread messages={issue.messages} me="driver" />
      {issue.status !== "resolved" && (
        <form action={action} className="grid gap-3">
          <label className="grid gap-1.5">
            <span className="text-sm font-semibold text-muted">Ta réponse au client</span>
            <textarea key={issue.messages.length} name="message" rows={3} required minLength={2} maxLength={1000} className="w-full rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
          </label>
          <FormMessage state={state} />
          <SubmitButton pending="Envoi…">Répondre au client</SubmitButton>
        </form>
      )}
    </section>
  );
}
