import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Chevron } from "@/components/icons";
import { DriverList, FaqList, LocalHero, RelatedLinks } from "@/components/local-page";
import { group } from "@/components/ui";
import { hubsOfCity, regionOfDepartment } from "@relais/shared";
import { getDepartment } from "@/lib/directory";
import { departmentFaq, isApproved } from "@/lib/local-content";
import { regionPath } from "@/lib/region-content";
import { breadcrumbs, departmentPath, faqSchema, graph, publicOrigin, publicPage } from "@/lib/seo";
import { publicFacts } from "@/lib/drivers/showcase";
import { photoUrl } from "@/lib/vehicles/photos";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

type Params = Promise<{ departement: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const d = await getDepartment((await params).departement);
  if (!d) return { title: "Département introuvable", robots: { index: false } };
  const path = departmentPath(d.department.slug);
  return publicPage({
    title: `VTC ${d.department.name} (${d.department.code}) : annuaire des chauffeurs`,
    description: `Trouvez un chauffeur VTC ${d.department.inName} et réservez directement auprès de lui. Villes desservies, véhicules et prix affichés avant votre demande.`,
    path, approved: isApproved(path),
  });
}

export default async function DepartmentPage({ params }: { params: Params }) {
  const { departement } = await params;
  // Paris est à la fois une ville et un département : une seule page.
  if (departement === "paris") permanentRedirect("/chauffeurs/paris");
  const d = await getDepartment(departement);
  if (!d) notFound();
  const { department, drivers, cities } = d;
  const origin = publicOrigin(), path = departmentPath(department.slug), faq = departmentFaq(department.inName, cities.map((c) => c.name), drivers.length);
  const [facts, photos] = await Promise.all([publicFacts(), Promise.all(drivers.map((x) => photoUrl(x.photoKey).catch(() => null)))]);
  const region = regionOfDepartment(department.code);
  const hubs = cities.flatMap((c) => hubsOfCity(c.slug));
  const jsonLd = graph(
    breadcrumbs(origin, [{ name: "Accueil", path: "/" }, { name: "Annuaire des chauffeurs VTC", path: "/chauffeurs" }, { name: `VTC ${department.name}`, path }]),
    {
      "@type": "ItemList", name: `Chauffeurs VTC ${department.inName}`, numberOfItems: drivers.length,
      itemListElement: drivers.map((x, i) => ({
        "@type": "ListItem", position: i + 1,
        item: { "@type": "TaxiService", name: x.company, url: `${origin}/${x.slug}`, areaServed: { "@type": "AdministrativeArea", name: department.name }, provider: { "@type": "LocalBusiness", name: x.company } },
      })),
    },
    faqSchema(faq),
  );
  return (
    <main className="mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 pt-3 sm:gap-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <LocalHero
        title={`Chauffeurs VTC ${department.inName}`}
        lead="Réservez directement auprès du chauffeur de votre choix, ou comparez les prix pour votre trajet."
        links={[
          { icon: "route", label: "Comparer les prix", detail: "Départ, arrivée et heure", href: "/reserver" },
          ...hubs.slice(0, 2).map((h) => ({ icon: h.kind === "aeroport" ? "plane" as const : "train" as const, label: h.name, detail: "Aller ou retour", href: `/chauffeurs/${h.citySlug}/${h.slug}` })),
        ]}
      />
      {cities.length > 0 && (
        <section aria-labelledby="villes" className="grid gap-4">
          <h2 id="villes" className="text-2xl">Par ville</h2>
          <ul className={`${group} sm:grid sm:grid-cols-2 sm:divide-y-0`}>
            {cities.map((c) => (
              <li key={c.slug}>
                <Link href={`/chauffeurs/${c.slug}`} className="relais-action flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-sunken">
                  <span className="min-w-0 flex-1 break-words font-medium">{c.name}</span>
                  <span className="text-sm text-muted">{c.drivers.length} chauffeur{c.drivers.length > 1 ? "s" : ""}</span><Chevron />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="titre-chauffeurs" className="grid gap-4">
        <div>
          <h2 id="titre-chauffeurs" className="text-2xl">{drivers.length > 1 ? `${drivers.length} chauffeurs réservables` : "Votre chauffeur"}</h2>
          <p className="mt-1 text-muted">Chauffeurs indépendants, vérifiés par Relais VTC.</p>
        </div>
        <DriverList drivers={drivers} photos={photos} facts={facts} showCity />
      </section>
      <FaqList faq={faq} />
      <RelatedLinks links={[...(region ? [{ href: regionPath(region.slug), label: `VTC ${region.name} : aéroports, gares et événements` }] : []), { href: "/chauffeurs", label: "Annuaire des chauffeurs VTC en France" }]} />
    </main>
  );
}
