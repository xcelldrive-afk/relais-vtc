import { IssueThread } from "@/components/issue-thread";
import { CLIENT_ISSUE_LABELS, issueKindsFor } from "@/lib/rides/issue-kinds";
import type { ClientIssue } from "@/lib/rides/issues";
import { IssueForm, IssueSteps } from "./issue-form";

const card = "rounded-2xl border border-line bg-raised p-5 sm:p-6";

export function ClientIssuePanel({ token, issue, rideStatus }: { token: string; issue: ClientIssue; rideStatus: string }) {
  const kinds = issueKindsFor(rideStatus), live = issue.status === "open" || issue.status === "answered";
  if (!issue.canWrite && issue.messages.length === 0) return null;
  const first = <IssueForm token={token} kinds={kinds} version={issue.messages.length} />;
  if (issue.messages.length === 0) return (
    <details id="probleme" className={card}>
      <summary className="min-h-11 cursor-pointer content-center font-semibold">Un problème avec cette course ?</summary>
      <div className="mt-4">{first}</div>
    </details>
  );
  return (
    <section id="probleme" aria-labelledby="probleme-titre" className={`grid gap-4 ${card}`}>
      <div>
        <h2 id="probleme-titre" className="text-lg">{live ? "Votre demande" : "Votre demande est réglée"}</h2>
        <p className="text-sm text-muted">{issue.kind && CLIENT_ISSUE_LABELS[issue.kind]}{issue.escalated && live && ". Relais VTC suit votre dossier."}</p>
      </div>
      <IssueThread messages={issue.messages} me="client" />
      {live ? <>
        {issue.status === "open" && <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">{issue.escalated ? "En attente d’une réponse." : issue.canEscalate ? "Votre chauffeur est prévenu. Vous pouvez aussi demander l’aide de Relais VTC." : "Votre chauffeur est prévenu. Sans réponse sous 24 heures, vous pourrez demander l’aide de Relais VTC ici."}</p>}
        <IssueForm token={token} kinds={null} version={issue.messages.length} />
        <IssueSteps token={token} canEscalate={issue.canEscalate} canResolve />
      </> : issue.canWrite && <details><summary className="min-h-11 cursor-pointer content-center font-semibold">Signaler autre chose</summary><div className="mt-4">{first}</div></details>}
    </section>
  );
}
