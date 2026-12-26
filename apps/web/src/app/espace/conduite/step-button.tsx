"use client";

import { useFormStatus } from "react-dom";

/** `quiet` : choix secondaire, plus petit que l'étape à franchir. */
export function StepButton({ label, quiet = false }: { label: string; quiet?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={quiet ? "min-h-14 w-full rounded-2xl border border-line bg-raised px-3 font-semibold disabled:opacity-60" : "relais-etape min-h-20 w-full rounded-3xl bg-brand px-4 font-display text-2xl font-bold text-brand-ink disabled:opacity-60"}>
      {pending ? "Un instant…" : label}
    </button>
  );
}
