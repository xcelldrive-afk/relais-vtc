import { useId } from "react";

export function BookingReferenceSearch({ action, value = "", error }: { action: string; value?: string; error?: string }) {
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-3 pb-5">
      <div>
        <h2 id={`${id}-title`} className="font-display text-lg font-medium">Retrouver une réservation</h2>
        <p className="text-sm text-muted">Recherche par numéro exact, quels que soient la date et l’état.</p>
      </div>
      <form method="get" action={action} role="search" className="relative">
        <label htmlFor={`${id}-reference`} className="sr-only">Référence de réservation</label>
        <input id={`${id}-reference`} name="reference" type="search" defaultValue={value} required maxLength={32} placeholder="RV-2612-000042"
          autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
          className="min-h-12 w-full rounded-xl border border-line bg-raised pl-4 pr-28 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
        <button type="submit" className="absolute right-0.5 top-0.5 min-h-11 rounded-lg px-4 text-sm font-semibold text-brand hover:bg-sunken">Retrouver</button>
      </form>
      {error && <p id={`${id}-error`} role="alert" className="rounded-xl bg-accent-soft p-3 text-sm text-ink">{error}</p>}
    </section>
  );
}
