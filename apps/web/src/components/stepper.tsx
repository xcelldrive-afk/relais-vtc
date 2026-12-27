"use client";

/** Compteur − / + (passagers, bagages), boutons de 48 px. */
export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-muted">{label}</span>
      <div className="flex min-h-12 items-center justify-between rounded-xl border border-line bg-raised">
        <button type="button" aria-label={`Moins de ${label.toLowerCase()}`} onClick={() => onChange(Math.max(min, value - 1))} className="h-12 w-12 text-xl">
          −
        </button>
        <span className="font-semibold tabular-nums" aria-live="polite">{value}</span>
        <button type="button" aria-label={`Plus de ${label.toLowerCase()}`} onClick={() => onChange(Math.min(max, value + 1))} className="h-12 w-12 text-xl">
          +
        </button>
      </div>
    </div>
  );
}
