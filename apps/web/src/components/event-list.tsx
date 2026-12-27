import Link from "next/link";
import { eventWhen, regionPath, type RegionEvent } from "@/lib/region-content";

/** Les événements dans l'ordre du calendrier. `link` : vers la page de la région, sur les pages nationales. */
export function EventList({ events, today, link = false }: { events: RegionEvent[]; today: string; link?: boolean }) {
  return (
    <ul className="grid gap-x-14 border-t border-line md:grid-cols-2 md:border-t-0">
      {events.map((x) => (
        <li key={x.region + x.name} className="border-b border-line py-6 md:border-b-0 md:border-t">
          <p className="text-sm font-medium text-brand">{eventWhen(x, today)}</p>
          <h3 className="mt-1.5 text-2xl leading-snug">{link ? <Link href={`${regionPath(x.region)}#evenements`} className="hover:underline">{x.name}</Link> : x.name}</h3>
          <p className="mt-1.5 text-muted">{x.city}. {x.text}</p>
          {!link && x.url && <a href={x.url} rel="noopener" target="_blank" className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">Site officiel<span className="sr-only"> : {x.name}, nouvel onglet</span></a>}
        </li>
      ))}
    </ul>
  );
}
