import type { Source } from "@/lib/city-guides";
import { longDate } from "@/lib/road-format";

/** D'où viennent les renseignements, et quand ils ont été relus. */
export function Sources({ sources, checked }: { sources: Source[]; checked: string }) {
  return (
    <section aria-labelledby="sources" className="border-t border-line pt-6 text-sm text-muted">
      <h2 id="sources" className="font-sans text-sm font-semibold text-ink">Sources</h2>
      <p className="mt-1">Renseignements relus le <time dateTime={checked}>{longDate(checked)}</time>.</p>
      {sources.length > 0 && <ul className="mt-2 grid">{sources.map((s) => <li key={s.url}><a href={s.url} rel="noopener" className="inline-flex min-h-11 items-center break-words underline underline-offset-4 hover:text-ink">{s.label}</a></li>)}</ul>}
    </section>
  );
}
