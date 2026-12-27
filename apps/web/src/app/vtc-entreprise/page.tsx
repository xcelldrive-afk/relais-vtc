import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { FaqList, LocalHero } from "@/components/local-page";
import { StepLine } from "@/components/step-line";
import { btn } from "@/components/ui";
import { BUSINESS_FAQ, BUSINESS_PATH, BUSINESS_ROLES, BUSINESS_STEPS } from "@/lib/business-content";
import { isApproved } from "@/lib/local-content";
import { hasFullApp } from "@/lib/pilot-config";
import { breadcrumbs, faqSchema, graph, publicOrigin, publicPage } from "@/lib/seo";

const description = "Chauffeur VTC pour les déplacements de votre société à Nantes : prix accepté avant chaque course, voyageur prévenu, relevé mensuel par centre de coûts.";
export const metadata: Metadata = publicPage({ title: "VTC entreprise à Nantes : prix validé avant chaque course", description, path: BUSINESS_PATH, approved: isApproved(BUSINESS_PATH) });

export default function BusinessLanding() {
  if (!hasFullApp(process.env)) notFound();
  const origin = publicOrigin();
  const data = graph(
    breadcrumbs(origin, [{ name: "Accueil", path: "/" }, { name: "Entreprises", path: BUSINESS_PATH }]),
    { "@type": "Service", name: "VTC pour les entreprises", serviceType: "Transport avec chauffeur sur réservation", description, url: `${origin}${BUSINESS_PATH}`,
      areaServed: { "@type": "City", name: "Nantes" }, provider: { "@type": "Organization", name: "Relais VTC", url: `${origin}/` }, audience: { "@type": "BusinessAudience", audienceType: "Entreprises" } },
    faqSchema(BUSINESS_FAQ),
  );
  return (
    <main className="mx-auto grid max-w-6xl gap-14 px-5 pt-4 sm:gap-20 sm:pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: data }} />
      <LocalHero title="VTC pour les entreprises à Nantes" lead="Vos équipes et vos visiteurs réservent un chauffeur. Votre société valide le prix avant chaque course et retrouve ses dépenses en fin de mois."
        links={[
          { icon: "plus", label: "Ouvrir un compte entreprise", detail: "Nom, SIRET et téléphone suffisent", href: "/inscription?espace=entreprise" },
          { icon: "user", label: "J’ai déjà un compte", detail: "Déplacements, courses et relevé", href: "/connexion?espace=entreprise" },
        ]} />
      <section aria-labelledby="etapes">
        <h2 id="etapes" className="text-3xl sm:text-4xl">Du besoin à la facture</h2>
        <div className="mt-10"><StepLine steps={BUSINESS_STEPS} /></div>
      </section>
      <section aria-labelledby="roles" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-12">
        <div>
          <h2 id="roles" className="text-3xl leading-tight sm:text-4xl">Chacun voit ce qui le concerne</h2>
          <p className="mt-4 max-w-md text-muted">Les prix restent entre les mains du référent. Une société ne voit jamais les données d’une autre.</p>
        </div>
        <dl className="divide-y divide-line border-y border-line">
          {BUSINESS_ROLES.map(([role, text]) => (
            <div key={role} className="grid gap-1.5 py-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)] sm:gap-6"><dt className="font-display text-lg font-medium">{role}</dt><dd className="text-muted">{text}</dd></div>
          ))}
        </dl>
      </section>
      <FaqList faq={BUSINESS_FAQ} />
      <section aria-labelledby="ouvrir" className="flex flex-wrap items-center justify-between gap-5 border-t border-line py-10">
        <h2 id="ouvrir" className="text-2xl">Présentez votre société</h2>
        <Link href="/inscription?espace=entreprise" className={btn.primary}>Ouvrir un compte entreprise</Link>
      </section>
    </main>
  );
}
