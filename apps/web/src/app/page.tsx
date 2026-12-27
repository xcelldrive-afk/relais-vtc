import type { Metadata } from "next";
import Link from "next/link";
import { hasFullApp } from "@/lib/pilot-config";
import { PassengerHome } from "@/components/passenger-home";
import { publicOrigin, publicPage, graph } from "@/lib/seo";

const title = "Relais VTC | Réservez votre chauffeur privé";
const description = "Choisissez votre chauffeur VTC, comparez le prix de votre trajet et demandez un transfert aéroport, gare ou toute autre adresse. Retrouvez votre chauffeur habituel.";
export const metadata: Metadata = {
  ...publicPage({ title, description, path: "/" }),
  title: { absolute: title },
};

export default function Home() {
  const fullApp = hasFullApp(process.env);
  const origin = publicOrigin();
  const schema = graph(
    { "@type": "Organization", "@id": origin + "/#organisation", name: "Relais VTC", legalName: "XCELL CARS&SERVICES", url: origin },
    { "@type": "WebSite", "@id": origin + "/#website", name: "Relais VTC", url: origin, publisher: { "@id": origin + "/#organisation" }, inLanguage: "fr-FR" },
    { "@type": "WebPage", name: title, description, url: origin, isPartOf: { "@id": origin + "/#website" } },
  );
  return (
    <main className="mx-auto max-w-6xl px-5">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema }} />
      <PassengerHome fullApp={fullApp} />
      <section aria-labelledby="titre-nantes" className="grid gap-5 border-t border-line py-14 md:grid-cols-[1fr_auto] md:items-center lg:py-18">
        <div>
          <p className="text-sm font-semibold text-brand">Loire-Atlantique · Nantes</p>
          <h2 id="titre-nantes" className="mt-2 text-3xl sm:text-4xl">Un VTC pour vos déplacements à Nantes</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted">Transferts entre l’aéroport Nantes Atlantique, la gare SNCF, le centre-ville et les communes de la métropole. Consultez les chauffeurs disponibles et préparez votre trajet.</p>
        </div>
        <Link href="/chauffeurs/nantes" className="relais-action inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-5 font-semibold text-brand-ink">Voir les VTC à Nantes</Link>
      </section>
      {fullApp && <section aria-labelledby="titre-entreprise" className="border-t border-line py-12">
        <h2 id="titre-entreprise" className="text-2xl">Vous réservez pour votre entreprise ?</h2>
        <p className="mt-2 max-w-xl text-muted">Découvrez les réservations professionnelles et les relevés par centre de coûts.</p>
        <Link href="/vtc-entreprise" className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold text-brand underline underline-offset-4">Découvrir l’espace entreprise</Link>
      </section>}
    </main>
  );
}
