import Link from "next/link";
import { eventWhen, regionPath, type RegionEvent } from "@/lib/region-content";

/** Accueil : des cartes qui glissent au doigt sur téléphone, une grille ailleurs. La date se lit en premier. */
export function EventCards({ events, today }: { events: RegionEvent[]; today: string }) {
  return (
    <ul className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-3 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4">
      {events.map((x) => (
        <li key={x.region + x.name} className="w-[78vw] max-w-80 shrink-0 snap-start sm:w-auto sm:max-w-none">
          <Link href={`${regionPath(x.region)}#evenements`} className="epure-ligne flex h-full min-h-60 flex-col rounded-[1.75rem] bg-sunken p-6">
            <span className="text-sm font-medium text-brand">{eventWhen(x, today)}</span>
            <h3 className="mt-3 text-2xl leading-[1.12]">{x.name}</h3>
            <span className="mt-auto block pt-8 leading-relaxed text-muted">{x.city}. {x.text}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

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
