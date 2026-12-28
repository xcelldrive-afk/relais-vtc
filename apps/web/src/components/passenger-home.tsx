import { hubsOfRegion, REGIONS, TRANSPORT_HUBS, hubBySlug, regionOfDepartment, hubDepartment } from "@relais/shared";
import Link from "next/link";
import { driversOfRegion, type DirectoryEntry } from "@/lib/directory";
import { HOME_ANSWER, homeFaq, HOME_STEPS } from "@/lib/home-content";
import { project } from "@/lib/france-map";
import { plural } from "@/lib/plural";
import { EVENTS, regionPath, upcoming } from "@/lib/region-content";
import { EventList } from "./event-list";
import { HeroMap } from "./hero-map";
import { Chevron } from "./icons";
import { PlaceSearch } from "./place-search";
import { RideSteps } from "./ride-steps";
import { Section } from "./scene-hero";
import { btn } from "./ui";

const BIG = [
  ["Aéroports", ["aeroport-paris-charles-de-gaulle", "aeroport-paris-orly", "aeroport-nice-cote-d-azur", "aeroport-lyon-saint-exupery", "aeroport-marseille-provence", "aeroport-toulouse-blagnac", "aeroport-bordeaux-merignac", "aeroport-nantes-atlantique"]],
  ["Gares", ["gare-du-nord-paris", "gare-de-lyon-paris", "gare-montparnasse", "gare-lyon-part-dieu", "gare-marseille-saint-charles", "gare-de-lille-europe", "gare-bordeaux-saint-jean", "gare-de-nantes"]],
] as const;

const DOTS = TRANSPORT_HUBS.map((h) => ({ ...project(h), kind: h.kind })).sort((a, b) => Number(a.kind === "aeroport") - Number(b.kind === "aeroport"));

/** Accueil national, côté client : une phrase, une recherche et la carte, puis les régions, les gares et aéroports, les événements, la course, les réponses. */
export function PassengerHome({ drivers, today, orders = false }: { /** Relais VTC confirme les courses au départ de toute la France. */ orders?: boolean; drivers: DirectoryEntry[]; today: string }) {
  const regions = REGIONS.map((r) => { const h = hubsOfRegion(r); return { code: r.code, name: r.name, href: regionPath(r.slug), airports: h.filter((x) => x.kind === "aeroport").length, stations: h.filter((x) => x.kind === "gare").length, drivers: driversOfRegion(drivers, r).length }; });
  const open = regions.filter((r) => r.drivers > 0).length;
  return (
    <main className="epure">
      <section aria-labelledby="titre-page" className="px-2 sm:px-4">
        <div className="mx-auto max-w-[96rem] rounded-[1.75rem] bg-deep text-surface md:rounded-[2.25rem]">
          <div className="mx-auto grid max-w-[84rem] items-center gap-10 px-5 pb-6 pt-12 sm:px-10 sm:pt-16 lg:min-h-[min(50rem,calc(100svh-7rem))] lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:gap-14 lg:py-10">
            <div className="grid gap-6 sm:gap-7">
              <h1 id="titre-page" className="accueil-titre">Votre VTC,<br />région par région.</h1>
              <p className="max-w-[34rem] text-lg leading-relaxed text-mist sm:text-xl">{orders ? "Partout en France, en réservant à l’avance. Quand un prix ferme s’affiche, votre course est confirmée dès l’envoi." : open > 0 ? "Choisissez un lieu : vous voyez s’il est desservi, puis le prix avant votre demande." : "Les réservations ouvrent territoire par territoire. Choisissez un lieu pour préparer votre arrivée."}</p>
              <PlaceSearch />
              {orders && <Link href="/reserver" className="relais-action inline-flex min-h-13 items-center justify-self-start rounded-full bg-mint px-8 font-semibold text-ink hover:bg-sand">Réserver</Link>}
            </div>
            <HeroMap regions={regions} dots={DOTS} />
          </div>
        </div>
      </section>
      <Section id="regions" title={<>Treize régions.<br />Une page pour chacune.</>}
        lead={orders ? "En vert, des chauffeurs à choisir vous-même. Ailleurs, Relais VTC vous attribue le vôtre." : open > 0 ? `Les régions en vert ont un chauffeur réservable aujourd’hui. Les autres ouvrent à mesure que des chauffeurs vérifiés nous rejoignent.` : "Les réservations ouvrent région par région, à mesure que des chauffeurs vérifiés nous rejoignent."}>
        <ul className="border-t border-hairline sm:columns-2 sm:gap-x-10 lg:columns-3">
          {regions.map((r) => (
            <li key={r.code} className="break-inside-avoid border-b border-hairline">
              <Link href={r.href} className="epure-ligne flex min-h-16 items-center gap-3 rounded-xl px-2 py-2.5">
                <span className="min-w-0 flex-1"><span className="block text-lg font-medium leading-snug tracking-tight">{r.name}</span><span className="block text-sm text-muted">{plural(r.airports, "aéroport")}, {plural(r.stations, "gare")}</span></span>
                {r.drivers > 0 && <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand">{plural(r.drivers, "chauffeur")}</span>}
                <Chevron />
              </Link>
            </li>
          ))}
        </ul>
      </Section>
      <Section id="aeroports-gares" title={<>À l’heure du vol.<br />À l’heure du train.</>} lead="Une arrivée retardée s’annonce depuis votre page de suivi : l’attente repart de la nouvelle heure." tone="gris">
        <div className="grid gap-12 md:grid-cols-2 md:gap-14">
          {BIG.map(([title, slugs]) => (
            <div key={title}>
              <h3 className="text-xl">{title}</h3>
              <ul className="mt-3 border-t border-line">
                {slugs.map((s) => { const h = hubBySlug(s)!, r = regionOfDepartment(hubDepartment(h))!; return (
                  <li key={s} className="border-b border-line"><Link href={`${regionPath(r.slug)}#${s}`} className="epure-ligne flex min-h-14 items-center justify-between gap-3 px-1 py-2"><span className="font-medium">{h.name}</span><Chevron /></Link></li>
                ); })}
              </ul>
            </div>
          ))}
        </div>
      </Section>
      <Section id="evenements" title="Les grands rendez‑vous, et comment en revenir." lead="Festivals, salons, courses : les prochains en France, avec les dates déjà publiées.">
        <EventList events={upcoming(EVENTS, today).slice(0, 8)} today={today} link />
      </Section>
      <Section id="course" title="Votre course, du premier clic à l’arrivée." tone="gris"><RideSteps steps={HOME_STEPS} /></Section>
      <Section id="questions" title="Relais VTC, en clair." lead={HOME_ANSWER}>
        <dl className="grid gap-x-14 gap-y-9 md:grid-cols-2">
          {homeFaq(orders).map((f) => <div key={f.question}><dt className="text-lg font-semibold tracking-tight">{f.question}</dt><dd className="mt-2 leading-relaxed text-muted">{f.answer}</dd></div>)}
        </dl>
        <div className="mt-14 flex flex-wrap gap-3">{(open > 0 || orders) && <Link href="/reserver" className={btn.primary}>Réserver</Link>}<Link href="/chauffeurs" className={btn.secondary}>Tous les départements</Link><Link href="/vtc-entreprise" className={btn.secondary}>Pour votre société</Link></div>
      </Section>
    </main>
  );
}
