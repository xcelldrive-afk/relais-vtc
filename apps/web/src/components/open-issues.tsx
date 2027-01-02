import { group, Row } from "@/components/ui";
import { dayLabel, timeLabel } from "@/lib/booking-labels";
import { ISSUE_LABELS } from "@/lib/rides/issue-kinds";
import type { OpenIssue } from "@/lib/rides/issues";

/** Un client attend une réponse : visible tant que personne n'a répondu. */
export function OpenIssues({ issues }: { issues: OpenIssue[] }) {
  if (issues.length === 0) return null;
  return (
    <section aria-labelledby="problemes" className="grid gap-3">
      <h2 id="problemes" className="text-xl">{issues.length > 1 ? `${issues.length} clients attendent ta réponse` : "Un client attend ta réponse"}</h2>
      <div className={group}>
        {issues.map((i) => (
          <Row key={i.id} href={`/espace/courses/${i.id}#probleme`} detail={<>Course de {timeLabel(i.pickupAt)}, <span className="lowercase">{dayLabel(i.pickupAt)}</span>{i.escalated && ". Relais VTC suit ce dossier"}</>}
            end={<span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-accent" />}>{ISSUE_LABELS[i.kind]}</Row>
        ))}
      </div>
    </section>
  );
}
