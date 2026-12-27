import Link from "next/link";
import { formatEuros } from "@relais/shared";
import { Chevron, Icon, type IconName } from "@/components/icons";
import { group } from "@/components/ui";
import { spokenLine } from "@/lib/drivers/showcase-kinds";
import type { DirectoryEntry } from "@/lib/directory";
import type { Fact, Faq } from "@/lib/local-content";
import type { DestinationPrices, LocalPrices } from "@/lib/local-prices";

const km = (m: number) => `${(m / 1000).toFixed(1).replace(".", ",")} km`;

/** Panneau d'ouverture : la réponse d'abord, puis les départs les plus demandés. */
export function LocalHero({ title, lead, links }: { title: string; lead: string; links: { icon: IconName; label: string; detail: string; href: string }[] }) {
  return (
    <section className="relative isolate overflow-hidden grid gap-8 rounded-[1.5rem] bg-deep p-6 text-surface sm:p-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-14">
      <svg aria-hidden="true" viewBox="0 0 900 400" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 -z-10 size-full" fill="none"><path d="M-30 365H260c145 0 140-205 310-205h360" stroke="#267872" strokeWidth="44" strokeLinecap="round" opacity=".6"/><path className="relais-route-draw" pathLength="1" d="M-30 365H260c145 0 140-205 310-205h360" stroke="#c0ebd2" strokeWidth="2" strokeLinecap="round"/></svg>
      <div className="relais-marketing-enter">
        <h1 className="max-w-[14ch] text-[clamp(2.4rem,6vw,4rem)] leading-[1.02]">{title}</h1>
        <p className="mt-4 max-w-md text-lg leading-relaxed text-mist">{lead}</p>
      </div>
      <ul className="relais-marketing-enter relais-marketing-delay divide-y divide-hairline rounded-2xl bg-raised p-2 text-ink shadow-[0_24px_48px_-32px_rgba(0,0,0,.5)]">
        {links.map((l) => (
          <li key={l.href + l.label}>
            <Link href={l.href} className="relais-action flex min-h-18 items-center gap-4 rounded-xl px-4 py-3 hover:bg-brand-soft">
              <Icon name={l.icon} className="size-6 text-brand" />
              <span className="min-w-0 flex-1"><span className="block font-medium">{l.label}</span><span className="block text-sm text-muted">{l.detail}</span></span>
              <Chevron />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Prix réels d'un trajet courant, calculés avec la grille de chaque chauffeur. */
export function PriceTable({ data }: { data: LocalPrices }) {
  return (
    <section aria-labelledby="prix" className="grid gap-4">
      <div>
        <h2 id="prix" className="text-2xl">Prix de la {data.from.name.replace(/^Gare/, "gare")} à l&apos;{data.to.name.replace(/^Aéroport/, "aéroport")}</h2>
        <p className="mt-1 text-muted">Environ {km(data.distanceM)} et {Math.round(data.durationS / 60)} minutes en voiture. Prix TTC pour toute la voiture, sans option.</p>
      </div>
      <table className="w-full text-left">
        <thead className="sr-only"><tr><th scope="col">Chauffeur</th><th scope="col">Prix TTC</th></tr></thead>
        <tbody className="divide-y divide-hairline border-y border-line">
          {data.prices.map((p) => (
            <tr key={p.slug}>
              <th scope="row" className="py-1 font-medium"><Link href={`/${p.slug}?depuis=${data.from.slug}`} className="inline-flex min-h-11 items-center break-words hover:underline">{p.company}</Link></th>
              <td className="py-1 text-right font-display text-xl font-medium tabular-nums">{formatEuros(p.cents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-muted">Calculés avec les tarifs actuels de chaque chauffeur. Le prix de votre trajet peut varier selon l&apos;heure et la circulation : celui affiché avant votre demande fait foi.{data.surcharged && ` ${DAY_PRICE}`}</p>
    </section>
  );
}

const DAY_PRICE = "Prix de jour, du lundi au samedi : certains chauffeurs majorent la nuit, le dimanche ou les jours fériés. La majoration est comprise dans le prix affiché avant votre demande.";
const drive = (s: number) => { const m = Math.round(s / 300) * 5; return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`; };

/** Fourchette réelle des chauffeurs de la ville ; chaque ligne ouvre le comparateur avec le trajet rempli. */
export function DestinationTable({ data }: { data: DestinationPrices }) {
  return (
    <section aria-labelledby="destinations" className="grid gap-4">
      <div>
        <h2 id="destinations" className="text-2xl">Vers les destinations courantes</h2>
        <p className="mt-1 text-muted">Au départ de la {data.from.name.replace(/^Gare/, "gare")}. Prix TTC pour toute la voiture, aller simple, sans option.</p>
      </div>
      <table className="w-full text-left">
        <thead className="sr-only"><tr><th scope="col">Destination</th><th scope="col">Prix TTC</th></tr></thead>
        <tbody className="divide-y divide-hairline border-y border-line">
          {data.rows.map((r) => (
            <tr key={r.slug}>
              <th scope="row" className="py-2 pr-3 font-medium">
                <Link href={`/reserver?depuis=${data.from.slug}&vers=${r.slug}`} prefetch={false} className="block min-h-11 content-center break-words hover:underline">{r.name}
                  <span className="block text-sm font-normal text-muted">{Math.round(r.distanceM / 1000)} km, environ {drive(r.durationS)}</span></Link>
              </th>
              <td className="py-2 text-right font-display text-lg font-medium tabular-nums">{r.minCents === r.maxCents ? formatEuros(r.minCents) : <><span className="whitespace-nowrap">{formatEuros(r.minCents)}</span> <span className="whitespace-nowrap font-sans text-sm font-normal text-muted">à {formatEuros(r.maxCents)}</span></>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-muted">Calculés avec les tarifs actuels des chauffeurs de cette page, jusqu&apos;au centre de la commune ou à l&apos;entrée du site. Choisissez une destination pour voir le prix de chacun. Le chauffeur confirme s&apos;il peut faire le trajet.{data.surcharged && ` ${DAY_PRICE}`}</p>
    </section>
  );
}

export function Facts({ title, facts }: { title: string; facts: Fact[] }) {
  if (facts.length === 0) return null;
  return (
    <section aria-labelledby="reperes" className="grid gap-4">
      <h2 id="reperes" className="text-2xl">{title}</h2>
      <dl className="divide-y divide-hairline border-y border-line">
        {facts.map((f) => (
          <div key={f.term} className="grid gap-1 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] sm:gap-6">
            <dt className="font-medium">{f.term}</dt><dd className="text-muted">{f.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Réponses visibles d'emblée : lisibles par une personne pressée comme par un moteur de réponse. */
export function FaqList({ faq }: { faq: Faq[] }) {
  return (
    <section aria-labelledby="questions" className="grid gap-5">
      <h2 id="questions" className="text-2xl">Questions fréquentes</h2>
      <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {faq.map((f) => <div key={f.question}><h3 className="font-sans text-base font-semibold">{f.question}</h3><p className="mt-1.5 text-muted">{f.answer}</p></div>)}
      </div>
    </section>
  );
}

export function RelatedLinks({ links }: { links: { href: string; label: string }[] }) {
  if (links.length === 0) return null;
  return (
    <nav aria-label="Autres pages" className={group}>
      {links.map((l) => <Link key={l.href} href={l.href} className="relais-action flex min-h-14 items-center justify-between gap-3 px-4 py-3 font-medium hover:bg-sunken">{l.label}<Chevron /></Link>)}
    </nav>
  );
}

const CATEGORY: Record<string, string> = { berline: "Berline", van: "Van", premium: "Premium", electrique: "Électrique" };

/** Les chauffeurs réservables, chacun vers sa page. `photos` : adresses signées, dans le même ordre. */
export function DriverList({ drivers, photos, facts, showCity = false }: { drivers: DirectoryEntry[]; photos: (string | null)[]; facts?: Map<string, string[]>; showCity?: boolean }) {
  return (
    <div className="grid gap-3">
      <ul className={group}>
        {drivers.map((d, i) => (
          <li key={d.slug}>
            <Link href={`/${d.slug}`} className="relais-action flex min-h-18 items-center gap-4 px-4 py-3 hover:bg-sunken">
              {photos[i] && (
                // eslint-disable-next-line @next/next/no-img-element -- adresse signée de courte durée, seau privé
                <img src={photos[i]!} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block break-words font-medium">{d.company}</span>
                <span className="block text-sm text-muted">{[showCity ? d.city : null, d.vehicle, d.category ? CATEGORY[d.category] ?? d.category : null, d.seats ? `${d.seats} places` : null].filter(Boolean).join(", ") || "Véhicule à préciser"}</span>
                {facts?.has(d.slug) && spokenLine(facts.get(d.slug)!) && <span className="block text-sm text-muted">{spokenLine(facts.get(d.slug)!)}</span>}
              </span>
              <span className="shrink-0 text-right"><span className="block text-xs text-muted">à partir de</span><span className="font-medium tabular-nums">{formatEuros(d.minimumCents)}</span></span>
              <Chevron />
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">« À partir de » est le minimum de course de chaque chauffeur. Le prix de votre trajet se calcule sur sa page.</p>
    </div>
  );
}
