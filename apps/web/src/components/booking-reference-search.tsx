export function BookingReferenceSearch({ action, value = "", error }: { action: string; value?: string; error?: string }) {
  return (
    <section aria-labelledby="reference-title" className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
      <div>
        <h2 id="reference-title" className="font-display text-lg font-bold">Retrouver une réservation</h2>
        <p className="text-sm text-muted">Recherche par référence exacte, indépendamment de la date et de l’état.</p>
      </div>
      <form method="get" action={action} role="search" className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <label htmlFor="reference" className="sr-only">Référence de réservation</label>
        <input id="reference" name="reference" defaultValue={value} required maxLength={32} placeholder="RV-2612-000042"
          autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-invalid={Boolean(error)}
          className="min-h-12 min-w-0 rounded-xl border border-line bg-surface px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
        <button type="submit" className="min-h-12 rounded-xl bg-brand px-4 font-bold text-brand-ink">Retrouver</button>
      </form>
      {error && <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm text-ink">{error}</p>}
    </section>
  );
}
