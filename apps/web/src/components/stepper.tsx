"use client";

/** Compteur accessible, partagé par les formulaires passager et chauffeur. */
export function Stepper({ label, value, min, max, onChange, warning = false }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; warning?: boolean }) {
  const button = "h-12 w-12 shrink-0 rounded-lg text-xl hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div role="group" aria-label={label} className="min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-muted">{label}{warning && <span className="ml-1 rounded-md bg-accent-soft px-1.5 py-0.5 text-xs font-semibold text-ink">À vérifier</span>}</span>
      <div className={`flex min-h-12 items-center justify-between rounded-xl border bg-raised ${warning ? "border-accent" : "border-line"}`}>
        <button type="button" aria-label={`Moins de ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} className={button}>−</button>
        <span className="font-semibold tabular-nums" aria-live="polite" aria-atomic="true"><span className="sr-only">{label} : </span>{value}</span>
        <button type="button" aria-label={`Plus de ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className={button}>+</button>
      </div>
    </div>
  );
}
