import { LOCAL_DATA_SOURCES, type TravelAdvice } from "@/lib/local-editorial";

/** Conseils d'organisation, visibles pour les voyageurs comme pour les moteurs. */
export function LocalTravelAdvice({ advice }: { advice: TravelAdvice }) {
  return (
    <section aria-labelledby="conseil-local" className="rounded-3xl border border-line bg-raised p-6 sm:p-8">
      <p className="mb-2 text-sm font-medium text-brand">Préparer votre déplacement</p>
      <h2 id="conseil-local" className="text-2xl leading-tight">{advice.title}</h2>
      <p className="mt-4 max-w-prose leading-relaxed text-muted">{advice.text}</p>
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
