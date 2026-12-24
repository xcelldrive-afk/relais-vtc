"use client";

import { useFormStatus } from "react-dom";

export function StepButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="relais-etape min-h-20 w-full rounded-3xl bg-brand px-4 font-display text-2xl font-bold text-brand-ink disabled:opacity-60">
      {pending ? "Un instant…" : label}
    </button>
  );
}
