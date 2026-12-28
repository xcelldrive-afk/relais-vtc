import Link from "next/link";
import { editorialParagraphs, LOCAL_DATA_SOURCES, visibleSections, type PageSection, type TravelAdvice } from "@/lib/local-editorial";
import { Chevron, Icon } from "@/components/icons";

/** Sommaire de vrais contenus, sans onglet caché ni JavaScript. */
export function LocalPageNav({ items }: { items: readonly PageSection[] }) {
  const links = visibleSections(items);
  if (!links.length) return null;
  return (
    <nav aria-label="Dans cette page" className="mx-auto mb-8 w-full max-w-6xl px-5 sm:mb-14">
      <div className="rounded-2xl border border-line bg-raised px-3 py-2 sm:flex sm:items-center sm:gap-3 sm:px-5">
        <p className="px-2 pt-2 text-xs font-semibold tracking-wide text-muted sm:shrink-0 sm:pt-0">Dans ce guide</p>
        <ul className="flex flex-wrap gap-1">
          {links.map(l => <li key={l.id}><a href={`#${l.id}`} className="epure-ligne inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium hover:bg-sunken focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">{l.label}<Chevron /></a></li>)}
        </ul>
      </div>
    </nav>
  );
}

/** Conseil de voyage éditorial : phrases lisibles, accès aux réponses et aux itinéraires déjà présents. */
export function LocalTravelAdvice({ advice, links = [] }: { advice: TravelAdvice; links?: { href: string; label: string }[] }) {
  const paragraphs = editorialParagraphs(advice.text);
  const primary = paragraphs[0] ?? advice.text;
  const follow = paragraphs.slice(1).join(" ");
  return (
    <section id="conseil-local" aria-labelledby="conseil-local-titre" className="scroll-mt-24 overflow-hidden rounded-3xl border border-line bg-raised">
      <div className="grid gap-6 p-6 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] sm:gap-10 sm:p-8 lg:p-10">
        <div className="min-w-0">
          <div className="mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand"><Icon name="route" className="size-6" /></div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand">Conseil de trajet local</p>
          <h2 id="conseil-local-titre" className="max-w-[22ch] text-balance text-2xl leading-tight sm:text-3xl">{advice.title}</h2>
        </div>
        <div className="min-w-0 self-center">
          <p className="max-w-prose text-lg font-medium leading-relaxed text-ink">{primary}</p>
          {follow && <p className="mt-4 max-w-prose leading-relaxed text-muted">{follow}</p>}
        </div>
      </div>
      {links.length > 0 && <nav aria-label="Pour préparer ce trajet" className="flex flex-wrap gap-x-6 gap-y-1 border-t border-line bg-sunken px-6 py-3 sm:px-8 lg:px-10">
        {links.map(l => <Link key={l.href} href={l.href} prefetch={false} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline">{l.label}<Chevron /></Link>)}
      </nav>}
    </section>
  );
}

export function LocalDataSources() {
  return (
    <section aria-labelledby="donnees-locales" className="border-t border-line pt-6 text-sm text-muted">
      <h2 id="donnees-locales" className="font-sans text-sm font-semibold text-ink">Données de repérage et horaires</h2>
      <p className="mt-2 max-w-prose">Les repères géographiques de notre annuaire s&apos;appuient sur les référentiels ci-dessous. Les distances indiquées à vol d&apos;oiseau ne sont pas des durées de route. Vérifiez les horaires et les conditions d&apos;accès auprès du transporteur ou de l&apos;organisateur avant votre départ.</p>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
        {LOCAL_DATA_SOURCES.map((s) => <li key={s.url}><a href={s.url} rel="noopener" className="inline-flex min-h-11 items-center underline underline-offset-4">{s.label}</a></li>)}
        <li><a href="https://www.sncf-connect.com/" rel="noopener" className="inline-flex min-h-11 items-center underline underline-offset-4">SNCF Connect, horaires des trains</a></li>
      </ul>
    </section>
  );
}
