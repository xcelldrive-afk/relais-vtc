import { REGIONS } from "@relais/shared";
import { ordersOpen } from "@/lib/orders/orders";
import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Chevron, Icon } from "@/components/icons";
import { DriverList } from "@/components/local-page";
import { btn, group } from "@/components/ui";
import { getDirectory, groupByCity, groupByDepartment, searchDirectory, type DirectoryFilters } from "@/lib/directory";
import { departmentsOfRegion } from "@/lib/department-view";
import { regionPath } from "@/lib/region-content";
import { breadcrumbs, departmentPath, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";
import { publicFacts } from "@/lib/drivers/showcase";
import { factLabel, isFact } from "@/lib/drivers/showcase-kinds";
import { photoUrl } from "@/lib/vehicles/photos";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

type Search = Promise<Record<string, string | string[] | undefined>>;
const CATEGORIES = [["", "Tous"], ["berline", "Berline"], ["van", "Van"], ["premium", "Premium"], ["electrique", "Électrique"]] as const;
const MAX_RESULTS = 60;
const CRUMBS = [{ name: "France", path: "/" }, { name: "Chauffeurs", path: "/chauffeurs" }];

function read(sp: Awaited<Search>): DirectoryFilters & { language: string; active: boolean } {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = one("q").trim().slice(0, 60), category = CATEGORIES.some(([v]) => v === one("vehicule")) ? one("vehicule") : "";
  const n = Number(one("passagers")), passengers = Number.isInteger(n) && n >= 1 && n <= 8 ? n : 1;
  const language = isFact(one("langue")) && one("langue").startsWith("lang-") ? one("langue") : "";
  return { q, category, passengers, language, active: !!q || !!category || !!language || passengers > 1 };
}

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  return publicPage({
    exact: true, title: "Chauffeurs VTC en France : régions et départements",
    description: "Les 13 régions et 96 départements de France métropolitaine, avec le nombre réel de chauffeurs VTC réservables aujourd’hui et les guides d’arrivée.",
    path: "/chauffeurs",
    // Un résultat de recherche n'est pas une page à référencer.
    approved: !read(await searchParams).active,
  });
}

export default async function DirectoryPage({ searchParams }: { searchParams: Search }) {
  const filters = read(await searchParams);
  const [directory, facts, orders] = await Promise.all([getDirectory(), publicFacts(), ordersOpen()]);
  // Seulement les langues vraiment proposées par un chauffeur de l'annuaire.
  const languages = [...new Set(directory.flatMap((d) => facts.get(d.slug) ?? []))].filter((f) => f.startsWith("lang-") && f !== "lang-fr").sort((a, b) => factLabel(a).localeCompare(factLabel(b), "fr"));
  if (filters.language && !languages.includes(filters.language)) languages.push(filters.language);
  const found = (filters.active ? searchDirectory(directory, filters) : []).filter((d) => !filters.language || facts.get(d.slug)?.includes(filters.language));
  const shown = found.slice(0, MAX_RESULTS), photos = await Promise.all(shown.map((d) => photoUrl(d.photoKey).catch(() => null)));
  const departments = groupByDepartment(directory), placed = new Set(departments.flatMap((d) => d.cities.map((c) => c.slug)));
  const count = new Map(departments.map((d) => [d.department.code, d.drivers.length]));
  const others = groupByCity(directory).filter((c) => !placed.has(c.slug));
  const input = "min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base text-ink outline-none focus:border-brand";
  return (
    <main>
      <Breadcrumbs items={CRUMBS} className="max-w-4xl" />
      <div className="mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 pt-3 sm:gap-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: pageGraph(publicOrigin(), webPage(publicOrigin(), { path: "/chauffeurs", name: "Trouver un chauffeur VTC", type: "CollectionPage" }), breadcrumbs(publicOrigin(), CRUMBS)) }} />
      <section className="grid gap-7 rounded-3xl bg-deep p-6 text-surface sm:p-10">
        <div>
          <h1 className="max-w-[16ch] text-[clamp(2.2rem,6vw,3.75rem)] leading-[1.04]">Trouver un chauffeur VTC</h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-mist">{directory.length > 0 ? "Des chauffeurs indépendants, vérifiés par Relais VTC. Réservez directement auprès de celui que vous choisissez." : orders ? "Aucun chauffeur à choisir vous-même pour le moment. Relais VTC confirme votre course dès la réservation et vous attribue le vôtre." : "Les réservations ouvrent territoire par territoire, à mesure que des chauffeurs vérifiés nous rejoignent. Aucun n’est réservable pour le moment."}</p>
        </div>
        {orders && <Link href="/reserver" className={btn.primary + " justify-self-start px-8"}>Réserver un trajet</Link>}
        {directory.length > 0 && <form action="/chauffeurs" role="search" className={`grid gap-3 rounded-2xl bg-raised p-4 text-ink sm:items-end ${languages.length ? "sm:grid-cols-3" : "sm:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_7rem_auto]"}`}>
          <label className={`grid gap-1.5 ${languages.length ? "sm:col-span-3" : ""}`}><span className="text-sm font-medium text-muted">Ville, département ou chauffeur</span><input name="q" type="search" defaultValue={filters.q} maxLength={60} placeholder="Nantes, 44…" className={input} /></label>
          <label className="grid gap-1.5"><span className="text-sm font-medium text-muted">Véhicule</span><select name="vehicule" defaultValue={filters.category} className={input}>{CATEGORIES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
          <label className="grid gap-1.5"><span className="text-sm font-medium text-muted">Passagers</span><input name="passagers" type="number" inputMode="numeric" min={1} max={8} defaultValue={filters.passengers} className={input} /></label>
          {languages.length > 0 && <label className="grid gap-1.5"><span className="text-sm font-medium text-muted">Langue parlée</span><select name="langue" defaultValue={filters.language} className={input}><option value="">Toutes</option>{languages.map((l) => <option key={l} value={l}>{factLabel(l)}</option>)}</select></label>}
          <button type="submit" className={`${btn.primary} ${languages.length ? "sm:col-span-3" : ""}`}><Icon name="search" />Chercher</button>
        </form>}
      </section>
      {filters.active && (
        <section aria-labelledby="resultats" className="grid gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id="resultats" className="text-2xl">{found.length === 0 ? "Aucun chauffeur trouvé" : `${found.length} chauffeur${found.length > 1 ? "s" : ""}`}</h2>
            <Link href="/chauffeurs" className={btn.quiet}>Effacer la recherche</Link>
          </div>
          {found.length === 0
            ? <p className="text-muted">Essayez une ville voisine, le numéro du département, un autre véhicule ou une autre langue.</p>
            : <DriverList drivers={shown} photos={photos} facts={facts} showCity />}
          {found.length > shown.length && <p className="text-sm text-muted">Les {shown.length} premiers sont affichés. Précisez votre recherche pour voir les autres.</p>}
        </section>
      )}
      {directory.length > 0 && (
        <section aria-labelledby="territoires" className="grid gap-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4"><h2 id="territoires" className="text-2xl">Territoires desservis</h2><Link href="/#regions" className={btn.quiet}>Voir la carte des régions<Chevron /></Link></div>
          <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {[...departments.map((d) => ({ key: d.department.code, title: d.department.name, href: d.department.code === "75" ? "/chauffeurs/paris" : departmentPath(d.department.slug), cities: d.cities })),
              ...(others.length ? [{ key: "autres", title: "Autres villes", href: null, cities: others }] : [])].map((t) => (
              <div key={t.key} className="grid content-start gap-2">
                <h3 className="text-lg">{t.href ? <Link href={t.href} className="inline-flex min-h-11 items-center gap-1 hover:underline">{t.title}<Chevron /></Link> : t.title}</h3>
                {t.cities.length > 0 && <ul className={group}>
                  {t.cities.map((c) => (
                    <li key={c.slug}><Link href={`/chauffeurs/${c.slug}`} className="relais-action flex min-h-12 items-center justify-between gap-3 px-4 py-2 hover:bg-sunken"><span className="break-words">VTC {c.name}</span><span className="text-sm tabular-nums text-muted">{c.drivers.length}</span></Link></li>
                  ))}
                </ul>}
              </div>
            ))}
          </div>
        </section>
      )}
      <section aria-labelledby="france" className="grid gap-8">
        <div><h2 id="france" className="text-2xl">Toute la France</h2><p className="mt-1 max-w-prose text-muted">{directory.length > 0 ? "Un nombre indique les chauffeurs réservables aujourd’hui. Ailleurs, la page aide à choisir sa gare ou son aéroport." : "Chaque page aide à choisir sa gare ou son aéroport, et annoncera les premiers chauffeurs."}</p></div>
        {REGIONS.map((r) => (
          <div key={r.slug}>
            <h3 className="text-lg"><Link href={regionPath(r.slug)} className="inline-flex min-h-11 items-center gap-1 hover:underline">{r.name}<Chevron /></Link></h3>
            <ul className="flex flex-wrap gap-x-5">
              {departmentsOfRegion(r.departments).map((d) => { const n = count.get(d.code) ?? 0; return <li key={d.code}><Link href={departmentPath(d.slug)} prefetch={false} className="inline-flex min-h-11 items-center text-muted hover:text-ink hover:underline">{d.name} ({d.code}){n > 0 && <span className="ml-1.5 rounded-full bg-brand-soft px-2 text-xs font-medium text-brand">{n}<span className="sr-only"> chauffeur{n > 1 ? "s" : ""}</span></span>}</Link></li>; })}
            </ul>
          </div>
        ))}
      </section>
      </div>
    </main>
  );
}
