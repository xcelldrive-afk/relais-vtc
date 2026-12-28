import { hubsOfRegion, REGIONS, hubBySlug, regionOfDepartment, hubDepartment } from "@relais/shared";
import Link from "next/link";
import { FILM_ACCUEIL } from "@/film/plans";
import { driversOfRegion, type DirectoryEntry } from "@/lib/directory";
import { HOME_ANSWER, homeFaq, HOME_FILM } from "@/lib/home-content";
import { EVENTS, regionPath, upcoming } from "@/lib/region-content";
import { EventList } from "./event-list";
import { FranceMap } from "./france-map";
import { Chevron, Icon } from "./icons";
import { PlaceSearch } from "./place-search";
import { RideFilm } from "./ride-film";
import { SceneHero, Section } from "./scene-hero";
import { btn } from "./ui";

const BIG = [
  ["Aéroports", ["aeroport-paris-charles-de-gaulle", "aeroport-paris-orly", "aeroport-nice-cote-d-azur", "aeroport-lyon-saint-exupery", "aeroport-marseille-provence", "aeroport-toulouse-blagnac", "aeroport-bordeaux-merignac", "aeroport-nantes-atlantique"]],
  ["Gares", ["gare-du-nord-paris", "gare-de-lyon-paris", "gare-montparnasse", "gare-lyon-part-dieu", "gare-marseille-saint-charles", "gare-de-lille-europe", "gare-bordeaux-saint-jean", "gare-de-nantes"]],
] as const;

/** Accueil national, côté client : une phrase, une recherche, la carte, les gares et aéroports, les événements, la course, les réponses. */
export function PassengerHome({ drivers, today, orders = false }: { /** Relais VTC confirme les courses au départ de toute la France. */ orders?: boolean; drivers: DirectoryEntry[]; today: string }) {
  const regions = REGIONS.map((r) => { const h = hubsOfRegion(r); return { code: r.code, name: r.name, href: regionPath(r.slug), airports: h.filter((x) => x.kind === "aeroport").length, stations: h.filter((x) => x.kind === "gare").length, drivers: driversOfRegion(drivers, r).length }; });
  const open = regions.filter((r) => r.drivers > 0).length;
  return (
    <main className="epure">
      <SceneHero cinematic film={FILM_ACCUEIL} title={<>Votre VTC,<br />région par région.</>} lead={orders ? "Partout en France, en réservant à l’avance. Quand un prix ferme s’affiche, votre course est confirmée dès l’envoi." : open > 0 ? "Choisissez un lieu : vous voyez s’il est desservi, puis le prix avant votre demande." : "Les réservations ouvrent territoire par territoire. Choisissez un lieu pour préparer votre arrivée."}>
        <PlaceSearch />
        <div className="flex flex-wrap items-center gap-3">
          {(open > 0 || orders) ? <Link href="/reserver" className={btn.primary + " min-h-13 px-6"}>Réserver un trajet<Chevron /></Link> : <Link href="#regions" className={btn.primary + " min-h-13 px-6"}>Explorer les régions<Chevron /></Link>}
          <Link href="/chauffeurs" className={btn.quiet}>Tous les départements<Chevron /></Link>
        </div>
        <nav aria-label="Destinations populaires" className="cinematic-shortcuts flex flex-wrap gap-2">
          <Link href="/chauffeurs/region/pays-de-la-loire#aeroport-nantes-atlantique" className="cinematic-pill"><Icon name="plane" className="size-4" /> Nantes Atlantique</Link>
          <Link href="/chauffeurs/region/ile-de-france" className="cinematic-pill"><Icon name="pin" className="size-4" /> Paris</Link>
          <Link href="#aeroports-gares" className="cinematic-pill"><Icon name="train" className="size-4" /> Gares et aéroports</Link>
        </nav>
      </SceneHero>
      <Section id="regions" title={<>Treize régions.<br />Une page pour chacune.</>}
        lead={orders ? "En vert, des chauffeurs à choisir vous-même. Ailleurs, Relais VTC vous attribue le vôtre." : open > 0 ? `Les régions en vert ont un chauffeur réservable aujourd’hui. Les autres ouvrent à mesure que des chauffeurs vérifiés nous rejoignent.` : "Les réservations ouvrent région par région, à mesure que des chauffeurs vérifiés nous rejoignent."}>
        <FranceMap regions={regions} />
      </Section>
      <Section id="aeroports-gares" title={<>À l’heure du vol.<br />À l’heure du train.</>} lead="Une arrivée retardée s’annonce depuis votre page de suivi : l’attente repart de la nouvelle heure." tone="gris">
        <div className="grid gap-5 md:grid-cols-2 md:gap-6">
          {BIG.map(([title, slugs]) => (
            <div key={title} className="cinematic-hubs rounded-[1.5rem] border border-line bg-raised p-5 sm:p-7">
              <h3 className="flex items-center gap-3 text-xl"><span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><Icon name={title === "Aéroports" ? "plane" : "train"} /></span>{title}</h3>
              <ul className="mt-5 border-t border-line">
                {slugs.map((s) => { const h = hubBySlug(s)!, r = regionOfDepartment(hubDepartment(h))!; return (
                  <li key={s} className="border-b border-line"><Link href={`${regionPath(r.slug)}#${s}`} className="epure-ligne flex min-h-14 items-center justify-between gap-3 rounded-lg px-2 py-2"><span className="font-medium">{h.name}</span><Chevron /></Link></li>
                ); })}
              </ul>
            </div>
          ))}
        </div>
      </Section>
      <Section id="evenements" title="Les grands rendez‑vous, et comment en revenir." lead="Festivals, salons, courses : les prochains en France, avec les dates déjà publiées.">
        <EventList events={upcoming(EVENTS, today).slice(0, 8)} today={today} link />
      </Section>
      <Section id="film" title="Votre course, du premier clic à l’arrivée." tone="gris"><RideFilm steps={HOME_FILM} /></Section>
      <Section id="questions" title="Relais VTC, en clair." lead={HOME_ANSWER}>
        <dl className="grid gap-x-14 gap-y-9 md:grid-cols-2">
          {homeFaq(orders).map((f) => <div key={f.question}><dt className="text-lg font-semibold tracking-tight">{f.question}</dt><dd className="mt-2 leading-relaxed text-muted">{f.answer}</dd></div>)}
        </dl>
        <div className="mt-14 flex flex-wrap gap-3">{(open > 0 || orders) && <Link href="/reserver" className={btn.primary}>Réserver</Link>}<Link href="/chauffeurs" className={btn.secondary}>Tous les départements</Link><Link href="/vtc-entreprise" className={btn.secondary}>Pour votre société</Link></div>
      </Section>
    </main>
  );
}
