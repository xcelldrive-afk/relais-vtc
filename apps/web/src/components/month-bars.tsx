/**
 * Histogramme mensuel : une seule série, barres fines ancrées à la base, le dernier mois en couleur pleine,
 * valeur au survol ou au clavier. Toujours accompagné d'un tableau des mêmes chiffres (lecture sans graphique).
 */
const monthShort = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`)).replace(".", "");
const monthLong = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));

export function MonthBars({ title, items }: { title: string; items: { month: string; value: number; label: string }[] }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <figure className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
      <figcaption className="font-display text-lg font-bold">{title}</figcaption>
      <div className="relative flex h-44 items-end gap-0.5 border-b border-hairline" role="group" aria-label={`${title} sur ${items.length} mois ; le détail est dans le tableau ci-dessous.`}>
        {items.map((it, i) => {
          const h = it.value === 0 ? 0 : Math.max(2, Math.round((it.value / max) * 100));
          return (
            <div key={it.month} className="group relative flex h-full flex-1 items-end justify-center" tabIndex={0} role="img" aria-label={`${monthLong(it.month)} : ${it.label}`}>
              <div className={`w-full max-w-6 rounded-t ${i === items.length - 1 ? "bg-brand" : "bg-brand/70"}`} style={{ height: `${h}%` }} />
              <span className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-lg bg-deep px-2 py-1 text-xs text-surface group-hover:block group-focus:block">
                {monthLong(it.month)} · {it.label}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex gap-0.5 text-center text-[11px] text-muted" aria-hidden="true">
        {items.map((it) => <span key={it.month} className="flex-1 first-letter:uppercase">{monthShort(it.month)}</span>)}
      </div>
    </figure>
  );
}
