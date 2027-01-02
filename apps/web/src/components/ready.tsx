import { Icon } from "@/components/icons";
import { group, Row, SectionHead } from "@/components/ui";
import type { Ready, ReadyStep } from "@/lib/drivers/ready";

/** Avancement : un segment par étape, lu « 4 sur 9 ». */
export function ReadyBar({ ready }: { ready: Ready }) {
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted"><strong className="font-display text-2xl font-medium tabular-nums text-ink">{ready.done}</strong> étape{ready.done > 1 ? "s" : ""} sur {ready.total}</p>
      <div aria-hidden="true" className="flex gap-1">{ready.steps.map((s) => <span key={s.code} className={`h-1.5 flex-1 rounded-full ${s.done ? "bg-brand" : s.waiting ? "bg-accent" : "bg-line"}`} />)}</div>
    </div>
  );
}

/** Accueil : les trois prochaines étapes, tant qu'il en reste. */
export function ReadyCard({ ready }: { ready: Ready }) {
  if (ready.todo.length === 0) return null;
  return (
    <section aria-labelledby="pret" className="grid gap-3">
      <SectionHead id="pret" title={ready.open ? "Compléter ta fiche" : "Pour recevoir des réservations"} href="/espace/profil/pret" link="Tout voir" />
      <ReadyBar ready={ready} />
      <ul className={group}>{ready.todo.slice(0, 3).map((s) => <li key={s.code}><Row href={s.href}>{s.title}</Row></li>)}</ul>
    </section>
  );
}

export function ReadySteps({ steps }: { steps: ReadyStep[] }) {
  return (
    <ul className={group}>
      {steps.map((s) => (
        <li key={s.code}>
          {s.done ? <div className="flex min-h-14 items-center gap-3 px-4 py-3"><Icon name="check" className="size-5 shrink-0 text-brand" /><span className="flex-1">{s.title}</span><span className="text-sm text-muted">Fait</span></div>
            : s.waiting ? <div className="grid min-h-14 content-center px-4 py-3"><span className="font-medium">{s.title}</span><span className="text-sm text-muted">{s.code === "intro" ? "En relecture. Rien à faire pour l’instant." : s.why}</span></div>
            : <Row href={s.href} detail={s.why}>{s.title}</Row>}
        </li>
      ))}
    </ul>
  );
}
