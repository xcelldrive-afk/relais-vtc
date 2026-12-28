import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { FaqList, RelatedLinks } from "@/components/local-page";
import { SceneHero } from "@/components/scene-hero";
import { StepLine } from "@/components/step-line";
import { btn } from "@/components/ui";
import { BUSINESS_PATH } from "@/lib/business-content";
import { PUBLISHER } from "@/lib/legal";
import { isApproved } from "@/lib/local-content";
import { PARTNER_FAQ, PARTNER_PROFILES, PARTNER_STEPS, PARTNERS_PATH } from "@/lib/partners-content";
import { hasFullApp } from "@/lib/pilot-config";
import { breadcrumbs, faqSchema, organizationId, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";

const crumbs = [{ name: "France", path: "/" }, { name: "Hôtels et agences", path: PARTNERS_PATH }], title = "VTC pour hôtels, conciergeries et agences";
const description = "Un chauffeur VTC pour vos clients : lien et QR code à votre nom, prix affiché avant la réservation, suivi des courses du mois. Hôtels, conciergeries, tour-opérateurs.";
export const metadata: Metadata = publicPage({ title, description, path: PARTNERS_PATH, approved: isApproved(PARTNERS_PATH) });

export default function PartnersLanding() {
  if (!hasFullApp(process.env)) notFound();
  const origin = publicOrigin(), [phone, tel] = PUBLISHER.phones[0];
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: pageGraph(origin,
        webPage(origin, { path: PARTNERS_PATH, name: title, description }), breadcrumbs(origin, crumbs),
        { "@type": "Service", "@id": `${origin}${PARTNERS_PATH}#service`, name: title, serviceType: "Mise en relation avec un chauffeur VTC, sur réservation", description, url: `${origin}${PARTNERS_PATH}`, provider: { "@id": organizationId(origin) }, audience: { "@type": "BusinessAudience", audienceType: "Hôtels, conciergeries, tour-opérateurs, agences de voyages" } },
        faqSchema(PARTNER_FAQ)) }} />
      <Breadcrumbs items={crumbs} />
      <SceneHero compact title="Un chauffeur pour vos clients." lead="Vous donnez un lien. Ils voient le prix, réservent et suivent leur course. Vous gardez la main sur le mois.">
        <div className="flex flex-wrap justify-center gap-3"><a href={`tel:${tel}`} className={btn.primary + " min-h-13 px-7"}>Appeler le {phone}</a><Link href={BUSINESS_PATH} className={btn.secondary + " min-h-13 px-7"}>Vos équipes voyagent aussi ?</Link></div>
      </SceneHero>
      <div className="mx-auto grid max-w-6xl gap-16 px-5 pb-16 sm:gap-24">
        <section aria-label="Selon votre métier" className="divide-y divide-line border-y border-line">
          {PARTNER_PROFILES.map((p) => (
            <div key={p.name} className="grid gap-4 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-14 lg:py-12">
              <div><h2 className="text-2xl leading-tight sm:text-3xl">{p.name}</h2><p className="mt-3 max-w-md text-muted">{p.need}</p></div>
              <ul className="grid gap-3 text-lg leading-snug">{p.today.map((x) => <li key={x} className="flex gap-3"><span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-brand" />{x}</li>)}</ul>
            </div>
          ))}
        </section>
        <section aria-labelledby="demarrer"><h2 id="demarrer" className="text-3xl sm:text-4xl">Pour commencer</h2><div className="mt-10"><StepLine steps={PARTNER_STEPS} /></div></section>
        <FaqList faq={PARTNER_FAQ} />
        <RelatedLinks links={[{ href: "/guides/vtc-7-personnes-van", label: "Transporter sept ou huit personnes" }, { href: "/guides/retrouver-son-chauffeur-aeroport", label: "Le point de rendez-vous à l’aéroport" }, { href: "/chauffeurs", label: "Les villes ouvertes" }]} />
      </div>
    </main>
  );
}
