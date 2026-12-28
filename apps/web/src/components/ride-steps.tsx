import type { CSSProperties } from "react";
import type { RideStep } from "@/lib/home-content";
import { Icon } from "./icons";

/** Les étapes d'une course, posées sur le ruban du logo : il descend d'une étape à l'autre, jusqu'à l'arrivée. Vertical sur téléphone. */
export function RideSteps({ steps }: { steps: readonly RideStep[] }) {
  return (
    <ol className="course relative grid lg:grid-cols-4">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 300 192" preserveAspectRatio="none" fill="none" className="course-ruban absolute left-7 top-7 hidden h-48 w-3/4 overflow-visible lg:block">
        <path vectorEffect="non-scaling-stroke" d="M0 0H38C68 0 60 64 90 64H138C168 64 160 128 190 128H238C268 128 260 192 290 192H300" />
      </svg>
      {steps.map((s, i) => (
        <li key={s.title} className="course-etape relative grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-5 pb-12 last:pb-0 lg:block lg:pb-0 lg:pr-10" style={{ "--i": i } as CSSProperties}>
          {i < steps.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[1.625rem] top-0 w-1 bg-brand lg:hidden" />}
          <span className={`relative grid size-14 place-items-center rounded-full ${i === steps.length - 1 ? "bg-accent text-[#12181d]" : "bg-brand text-brand-ink"}`}><Icon name={s.icon} className="size-6" /></span>
          <div className="pt-2.5 lg:pt-6">
            <h3 className="text-2xl leading-tight">{s.title}</h3>
            <p className="mt-2.5 max-w-md leading-relaxed text-muted">{s.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
