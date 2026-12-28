import { regionalAirportPath } from "@/lib/regional-airport-content";
import { WestRouteLinks } from "@/components/west-transfer-landing";
import { hubBySlug, hubPlace } from "@relais/shared";
import Link from "next/link";
import type { Metadata } from "next";
import { AirportInterestLinks } from "@/components/airport-interest-links";
import { BookingStart } from "@/components/booking-start";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { FaqList } from "@/components/local-page";
import { SceneHero } from "@/components/scene-hero";
import { Sources } from "@/components/sources";
import { btn } from "@/components/ui";
import { Icon, Chevron } from "@/components/icons";
import { airportEntries, AIRPORT_TRANSFERS, HOTEL_TRANSFERS, NANTES_HOTEL_TRANSFERS, BOOKING_HOTEL_GUIDE, type AirportEntry, type TransferMode } from "@/lib/airport-transfers";
import { TRANSFER_CONTENT } from "@/lib/airport-transfer-content";
import { getStaticDirectory, groupByCity } from "@/lib/directory";
import { isApproved } from "@/lib/local-content";
import { ordersOpen, ordersOpenIn } from "@/lib/orders/orders";
import { hasFullApp } from "@/lib/pilot-config";
import { breadcrumbs, faqSchema, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";
import { TransferLanguages } from "@/components/international-transfer";
import { TRANSFER_ALTERNATES } from "@/lib/transfer-languages";
import { fitTitle } from "@/lib/seo-paths";

export function transferMetadata(mode: TransferMode): Metadata {
  const c = TRANSFER_CONTENT[mode];
  const base=publicPage({ exact: true, path: c.path, title: fitTitle(c.title), description: c.description, approved: isApproved(c.path) });
  return mode === "airports" ? {...base, alternates:{canonical:c.path,languages:TRANSFER_ALTERNATES}} : base;
}

function AirportCard({ entry }: { entry: AirportEntry }) {
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Icon name="plane" className="size-5" /></span>
        <div className="min-w-0 flex-1"><h3 className="text-lg font-semibold leading-snug">{entry.hub.name}</h3><p className="mt-1 text-sm text-muted">{[entry.iata, entry.detail].filter(Boolean).join(" · ")}</p></div>
      </div>
      <p className="text-sm text-muted">{entry.drivers > 0 ? `${entry.drivers} chauffeur${entry.drivers > 1 ? "s" : ""} dans l’annuaire local` : entry.bookable ? "Demande via le réseau : vérifiez la disponibilité." : "Consultez la situation locale avant de réserver."}</p>
      {entry.bookable && <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2"><Link href={entry.from} className={btn.primary + " text-center"} prefetch={false}>Départ aéroport<span className="sr-only"> : {entry.hub.name}</span></Link><Link href={entry.to} className={btn.secondary + " text-center"} prefetch={false}>Vers l&apos;aéroport<span className="sr-only"> : {entry.hub.name}</span></Link></div>}
      <Link href={regionalAirportPath(entry.hub.slug) ?? entry.regionHref} prefetch={false} className="mt-auto flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline">Voir les transferts et destinations<Chevron /><span className="sr-only"> : {entry.hub.name}</span></Link>
    </li>
  );
}

export async function AirportTransferLanding({ mode }: { mode: TransferMode }) {
  const c = TRANSFER_CONTENT[mode], local = mode === "nantes";
  const [drivers, orders] = await Promise.all([getStaticDirectory(), local ? ordersOpenIn("44") : ordersOpen()]);
  const nantes = hubBySlug("aeroport-nantes-atlantique")!;
  const airportRows = mode === "airports" ? airportEntries(drivers, orders) : [];
  const count = local ? groupByCity(drivers).find(x => x.slug === "nantes")?.drivers.length ?? 0 : drivers.length;
  const bookable = count > 0 || orders;
  const origin = publicOrigin(), crumbs = [{name:"France",path:"/"},{name:"Trajets",path:"/trajets"},...(local ? [{name:"Aéroport et hôtel",path:HOTEL_TRANSFERS}] : []),{name:c.label,path:c.path}];
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:pageGraph(origin,webPage(origin,{path:c.path,name:c.title,description:c.description,cites:c.sources.map(s=>s.url),checked:"2026-12-28"}),breadcrumbs(origin,crumbs),faqSchema(c.faq))}} />
      <Breadcrumbs items={crumbs} />
      {mode === "airports" && <div className="mx-auto w-full max-w-6xl px-5"><TransferLanguages/></div>}
      <SceneHero compact title={c.h1} lead={c.lead}>
        {bookable ? <BookingStart from={local ? hubPlace(nantes) : null} city={local ? "nantes" : undefined} account={hasFullApp(process.env)} /> : <div className="grid justify-items-center gap-3"><p className="text-muted">Vérifiez les zones où les réservations sont ouvertes.</p><Link href="/chauffeurs" className={btn.primary}>Voir les chauffeurs</Link></div>}
        {mode !== "airports" && <p className="max-w-2xl text-sm text-muted">Indiquez l&apos;adresse complète de l&apos;hôtel. Pour le retour, inversez le trajet. Le nombre de passagers et les bagages se renseignent ensuite.</p>}
      </SceneHero>
      <div className="mx-auto grid max-w-6xl gap-12 px-5 pb-20 sm:gap-20">
        {mode === "airports" && <section aria-labelledby="aeroports" className="grid gap-5">
          <div><h2 id="aeroports" className="text-3xl leading-tight">Choisissez votre aéroport</h2><p className="mt-2 max-w-prose text-muted">Les aéroports sont classés avec les départs réservables en premier. Les autres liens servent à préparer l&apos;arrivée sans promettre une voiture.</p></div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{airportRows.slice(0,9).map(entry => <AirportCard key={entry.hub.slug} entry={entry} />)}</ul>
          {airportRows.length > 9 && <details className="rounded-2xl border border-line p-4"><summary className="cursor-pointer font-semibold">Voir les autres aéroports du répertoire ({airportRows.length-9})</summary><ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{airportRows.slice(9).map(entry => <AirportCard key={entry.hub.slug} entry={entry} />)}</ul></details>}
        </section>}
        {mode === "hotels" && <section aria-labelledby="hotel-points" className="rounded-3xl bg-deep p-6 text-surface sm:p-10">
          <div className="grid gap-6 sm:grid-cols-2"><div><h2 id="hotel-points" className="text-3xl leading-tight">Une adresse, pas seulement un nom d’hôtel</h2><p className="mt-4 max-w-prose text-mist">Les chaînes hôtelières ont parfois plusieurs établissements dans une même ville. Utilisez l&apos;adresse de votre confirmation et prévoyez le lieu réel d&apos;accueil.</p></div>
          <div className="grid gap-3 self-center"><Link href={AIRPORT_TRANSFERS} className="rounded-xl border border-white/25 px-4 py-4 font-medium hover:underline">Choisir mon aéroport</Link><Link href={NANTES_HOTEL_TRANSFERS} className="rounded-xl border border-white/25 px-4 py-4 font-medium hover:underline">Transfert à Nantes Atlantique</Link><Link href={BOOKING_HOTEL_GUIDE} className="rounded-xl border border-white/25 px-4 py-4 font-medium hover:underline">Mon hôtel est réservé sur Booking.com</Link></div></div>
        </section>}
        {local && <section aria-labelledby="depart-nte" className="grid gap-4 rounded-3xl border border-line bg-raised p-6 sm:p-8">
          <h2 id="depart-nte" className="text-2xl">Nantes Atlantique (NTE) : préparer votre arrivée</h2>
          <p className="text-muted">Pour un départ depuis l&apos;aéroport ou un retour vers le terminal, utilisez les adresses exactes de votre séjour. {count > 0 ? `${count} chauffeur${count > 1 ? "s" : ""} dans l’annuaire de Nantes.` : orders ? "Vérifiez le prix et la disponibilité du réseau." : "Les réservations en ligne ne sont pas annoncées disponibles ici actuellement."}</p>
          <div className="flex flex-wrap gap-3">{bookable && <><Link href="/reserver?depuis=aeroport-nantes-atlantique" className={btn.primary}>Aéroport → hôtel</Link><Link href="/reserver?vers=aeroport-nantes-atlantique" className={btn.secondary}>Hôtel → aéroport</Link></>}<Link href="/chauffeurs/nantes" className={btn.quiet}>Annuaire de Nantes<Chevron /></Link></div>
          <p className="text-sm text-muted">La liste officielle des hôtels proches de l&apos;aéroport est disponible dans les sources. Aucun partenariat hôtelier n&apos;est revendiqué.</p>
        </section>}
        {(mode === "airports" || local) && <WestRouteLinks/>}
        {c.sections.map((s,i)=><section key={s.title} aria-labelledby={`organisation-${i}`} className="grid gap-5 border-t border-line pt-7 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.3fr)] sm:gap-12">
          <h2 id={`organisation-${i}`} className="text-2xl leading-tight sm:text-3xl">{s.title}</h2><div className="grid gap-4 leading-relaxed text-muted"><p>{s.text}</p><ul className="grid gap-3">{s.points.map(p=><li key={p} className="flex items-start gap-2.5"><Icon name="check" className="mt-1 size-4 shrink-0 text-brand" /><span>{p}</span></li>)}</ul></div>
        </section>)}
        <FaqList faq={c.faq} />
        <section aria-labelledby="plus-transferts" className="grid gap-4"><h2 id="plus-transferts" className="text-2xl">Préparer la suite du voyage</h2><AirportInterestLinks current={c.path}/></section>
        <Sources sources={c.sources} checked="2026-12-28" />
      </div>
    </main>
  );
}
