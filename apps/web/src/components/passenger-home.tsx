import { TransferLanguages } from "@/components/international-transfer";
import { AirportInterestLinks } from "@/components/airport-interest-links";
import { hubsOfRegion, REGIONS, TRANSPORT_HUBS, hubBySlug, regionOfDepartment, hubDepartment } from "@relais/shared";
import Link from "next/link";
import { driversOfRegion, type DirectoryEntry } from "@/lib/directory";
import { HOME_ANSWER, homeFaq, HOME_FIGURES, HOME_STEPS } from "@/lib/home-content";
import { project } from "@/lib/france-map";
import { glued, plural } from "@/lib/plural";
import { EVENTS, regionPath, upcoming } from "@/lib/region-content";
import { choiceGuides } from "@/lib/guides";
import { EventCards } from "./event-list";
import { GuideList } from "./guide-links";
import { HomeHero } from "./home-hero";
import { Chevron, IconBadge } from "./icons";
import { NightRide } from "./night-ride";
import { RUBAN } from "./relais-mark";
import { Section } from "./scene-hero";

const BIG = [
  ["Aéroports", ["aeroport-paris-charles-de-gaulle", "aeroport-paris-orly", "aeroport-nice-cote-d-azur", "aeroport-lyon-saint-exupery", "aeroport-marseille-provence", "aeroport-toulouse-blagnac", "aeroport-bordeaux-merignac", "aeroport-nantes-atlantique"]],
  ["Gares", ["gare-du-nord-paris", "gare-de-lyon-paris", "gare-montparnasse", "gare-lyon-part-dieu", "gare-marseille-saint-charles", "gare-de-lille-europe", "gare-bordeaux-saint-jean", "gare-de-nantes"]],
] as const;

const DOTS = TRANSPORT_HUBS.map((h) => ({ ...project(h), slug: h.slug, kind: h.kind, region: regionPath(regionOfDepartment(hubDepartment(h))!.slug) })).sort((a, b) => Number(a.kind === "aeroport") - Number(b.kind === "aeroport"));

/** Accueil national, côté client : une phrase, une recherche et la carte, puis la course au fil du défilement, les repères, les régions, les gares et aéroports, les événements, les réponses. */
export function PassengerHome({ drivers, today, orders = false }: { /** Relais VTC confirme les courses au départ de toute la France. */ orders?: boolean; drivers: DirectoryEntry[]; today: string }) {
  const regions = REGIONS.map((r) => { const h = hubsOfRegion(r); return { code: r.code, name: r.name, href: regionPath(r.slug), airports: h.filter((x) => x.kind === "aeroport").length, stations: h.filter((x) => x.kind === "gare").length, drivers: driversOfRegion(drivers, r).length }; });
  const open = regions.filter((r) => r.drivers > 0).length, bookable = open > 0 || orders;
  return (
    <main className="epure">
      <HomeHero orders={orders} regions={regions} dots={DOTS} lead={orders ? "Réservez à l’avance, partout en France. Si un prix ferme s’affiche, votre course est confirmée dès l’envoi." : open > 0 ? "Cherchez un lieu : vous saurez s’il est desservi. Le prix s’affiche avant votre demande." : "Aucun chauffeur n’est encore réservable en ligne. Vous pouvez déjà chercher un lieu et préparer votre arrivée."} />
      <NightRide title="Comment se passe votre course" steps={HOME_STEPS} end={<Link href={bookable ? "/reserver" : "#titre-page"} className="relais-action mt-6 inline-flex min-h-13 items-center rounded-full bg-mint px-7 font-semibold text-ink hover:bg-sand">{bookable ? "Réserver" : "Chercher un lieu"}</Link>} />
      <section aria-labelledby="reperes" className="reperes bg-deep">
        <div className="mx-auto max-w-[84rem] px-5 pb-20 pt-10 sm:px-10 sm:pb-28 sm:pt-14">
          <h2 id="reperes" className="text-lg !font-medium !tracking-tight sm:text-xl">Prix, attente et annulation</h2>
          <dl className="mt-8 grid gap-10 sm:mt-10 md:grid-cols-3 md:gap-8">
            {HOME_FIGURES.map((f) => <div key={f.term} className="repere"><dt><span aria-hidden="true" className="repere-chiffre">{f.figure}{f.unit && <small>{f.unit}</small>}</span><span className="mt-5 block text-lg font-semibold">{f.term}</span></dt><dd className="mt-1.5 max-w-sm leading-relaxed text-mist">{f.text}</dd></div>)}
          </dl>
        </div>
      </section>
      <Section id="regions" split title="Choisissez votre région"
        lead={orders ? "Dans les régions en vert, vous choisissez votre chauffeur. Ailleurs, Relais VTC vous en attribue un." : open > 0 ? `Les régions en vert ont un chauffeur réservable aujourd’hui. Les autres ouvriront quand des chauffeurs vérifiés s’y inscriront.` : "Les réservations ouvrent région par région, quand des chauffeurs vérifiés s’y inscrivent."}>
        <ul className="border-t border-line">
          {regions.map((r) => (
            <li key={r.code} className="border-b border-line">
              <Link href={r.href} className="epure-ligne flex min-h-[4.5rem] items-center gap-4 rounded-xl px-2 py-3">
                <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:justify-between sm:gap-6"><span className="region-nom block font-medium">{r.name}</span><span className="mt-0.5 block text-sm text-muted sm:mt-0 sm:shrink-0">{plural(r.airports, "aéroport")}, {plural(r.stations, "gare")}</span></span>
                {r.drivers > 0 && <span className="shrink-0 rounded-full bg-brand px-3 py-1.5 text-sm font-medium text-brand-ink">{plural(r.drivers, "chauffeur")}</span>}
                <Chevron />
              </Link>
            </li>
          ))}
        </ul>
      </Section>
      <Section id="aeroports-gares" wide title="Aéroports et gares" lead="Votre vol ou votre train a du retard ? Signalez-le depuis votre page de suivi : l’attente gratuite repart de la nouvelle heure." tone="gris">
        <div className="grid gap-4 md:grid-cols-2">
          {BIG.map(([title, slugs]) => (
            <div key={title} className="rounded-[1.75rem] bg-raised p-5 sm:p-8">
              <h3 className="flex items-center gap-3 text-2xl"><IconBadge name={title === "Gares" ? "train" : "plane"} />{title}</h3>
              <ul className="mt-5">
                {slugs.map((s) => { const h = hubBySlug(s)!, r = regionOfDepartment(hubDepartment(h))!; return (
                  <li key={s} className="border-t border-hairline"><Link href={`${regionPath(r.slug)}#${s}`} className="epure-ligne flex min-h-14 items-center justify-between gap-3 rounded-xl px-1 py-2"><span className="font-medium">{h.name}</span><Chevron /></Link></li>
                ); })}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 grid gap-4"><TransferLanguages/><AirportInterestLinks /></div>
      </Section>
      <Section id="evenements" wide title="Événements à venir" lead="Festivals, salons et courses en France dont les dates sont publiées.">
        <EventCards events={upcoming(EVENTS, today).slice(0, 8)} today={today} />
      </Section>
      <Section id="choisir" wide title="Taxi, Uber ou chauffeur privé ?" lead="Pour partir tout de suite, prenez un taxi. En grande ville, une application convient aussi. Pour un trajet prévu, réservez un chauffeur privé." tone="gris"><GuideList guides={choiceGuides()} /></Section>
      <Section id="questions" split title="Questions fréquentes" lead={HOME_ANSWER}>
        <dl className="border-t border-line">
          {homeFaq(orders).map((f) => <div key={f.question} className="border-b border-line py-7"><dt className="text-xl font-semibold tracking-tight">{glued(f.question)}</dt><dd className="mt-2.5 max-w-2xl text-lg leading-relaxed text-muted">{glued(f.answer)}</dd></div>)}
        </dl>
      </Section>
      <section aria-labelledby="depart" className="px-2 sm:px-4">
        <div className="relative isolate mx-auto max-w-[96rem] overflow-clip rounded-[1.75rem] bg-deep px-5 py-16 text-surface sm:px-10 sm:py-24 md:rounded-[2.25rem] lg:px-16 lg:py-32">
          <svg aria-hidden="true" focusable="false" viewBox="0 0 48 48" fill="none" className="fin-ruban -z-10 max-sm:hidden"><path d={RUBAN} stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <h2 id="depart" className="max-w-[13ch] text-balance text-[clamp(2.75rem,8vw,6.5rem)] leading-[.96] !tracking-[-.045em]">Préparez votre prochain trajet</h2>
          <div className="mt-9 flex flex-wrap gap-3 sm:mt-12">
            {bookable && <Link href="/reserver" className="relais-action inline-flex min-h-14 items-center rounded-full bg-mint px-8 text-lg font-semibold text-ink hover:bg-sand">Réserver</Link>}
            {[["/chauffeurs", "Tous les départements"], ["/vtc-entreprise", "Pour votre société"]].map(([href, label]) => <Link key={href} href={href!} className="relais-action inline-flex min-h-14 items-center rounded-full border border-mist/35 px-6 font-medium text-sand hover:bg-white/10">{label}</Link>)}
          </div>
        </div>
      </section>
    </main>
  );
}
