import { AirportInterestLinks } from "@/components/airport-interest-links";
import { HOTEL_TRANSFERS, AIRPORT_TRANSFERS } from "@/lib/airport-transfers";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { GuideLinks,guideIcon } from "@/components/guide-links";
import {IconBadge} from "@/components/icons";
import {JourneyRibbon} from "@/components/journey-ribbon";
import { FaqList } from "@/components/local-page";
import { Sources } from "@/components/sources";
import { btn } from "@/components/ui";
import { contextualGuides } from "@/lib/internal-links";
import { guideBySlug, GUIDES, GUIDES_PATH, guidePath } from "@/lib/guides";
import { isApproved } from "@/lib/local-content";
import { breadcrumbs, faqSchema, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";
import { fitTitle } from "@/lib/seo-paths";

type Params = Promise<{ guide: string }>;
export const generateStaticParams = () => GUIDES.map((g) => ({ guide: g.slug }));
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const g = guideBySlug((await params).guide);
  if (!g) return { title: "Guide introuvable", robots: { index: false } };
  const path = guidePath(g.slug);
  return publicPage({ exact: true, title: fitTitle(g.seoTitle ?? g.title), description: g.description, path, approved: isApproved(path) });
}

/** La réponse en premier, en grand : une personne pressée peut s'arrêter là. */
export default async function GuidePage({ params }: { params: Params }) {
  const g = guideBySlug((await params).guide);
  if (!g) notFound();
  const origin = publicOrigin(), path = guidePath(g.slug), crumbs = [{ name: "France", path: "/" }, { name: "Guides", path: GUIDES_PATH }, { name: g.label, path }];
  const others = contextualGuides(g.slug);
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: pageGraph(origin,
        webPage(origin, { path, name: g.title, description: g.description, published: g.published, checked: g.checked, cites: g.sources.map((s) => s.url) }),
        breadcrumbs(origin, crumbs), faqSchema([{ question: g.title, answer: g.answer }, ...g.faq])) }} />
      <Breadcrumbs items={crumbs} />
      <article className="mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 pt-6 sm:gap-16 sm:pt-12">
        <header>
          <div className="mb-3"><IconBadge name={guideIcon(g.slug)}/></div>
          <h1 className="max-w-[20ch] text-balance text-[clamp(2.25rem,6vw,4rem)] leading-[1.03]">{g.title}</h1>
          <p className="mt-6 max-w-2xl text-xl leading-relaxed sm:text-2xl sm:leading-relaxed">{g.answer}</p>
          <p className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2"><Link href={g.slug === "transfert-aeroport-booking" ? HOTEL_TRANSFERS : g.slug === "taxi-aeroport" ? AIRPORT_TRANSFERS : g.slug === "taxi-gare" ? "/reserver" : "/chauffeurs"} className={btn.primary}>{g.slug === "transfert-aeroport-booking" ? "Préparer mon transfert hôtel" : g.slug === "taxi-aeroport" ? "Choisir mon aéroport" : g.slug === "taxi-gare" ? "Préparer mon transfert gare" : "Voir les villes ouvertes"}</Link></p>
          {["transfert-aeroport-booking","taxi-aeroport","taxi-gare"].includes(g.slug) && <div className="mt-6 max-w-xl"><JourneyRibbon from={g.slug==="taxi-gare"?"station":"airport"} to={g.slug==="transfert-aeroport-booking"?"hotel":"address"}/></div>}
        </header>
        {g.parts.map((p) => (
          <section key={p.title} className="grid gap-3 border-t border-line pt-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)] sm:gap-8">
            <h2 className="text-2xl leading-tight">{p.title}</h2>
            <div className="grid gap-3 leading-relaxed text-muted">
              {p.text && <p>{p.text}</p>}
              {p.table && <table className="w-full text-left"><thead><tr className="border-b border-line text-sm">{p.table.head.map((h, i) => <th key={h} scope="col" className={`py-2.5 font-medium text-ink ${i ? "pl-4" : ""}`}>{h}</th>)}</tr></thead>
                <tbody>{p.table.rows.map(([a, b]) => <tr key={a} className="border-b border-hairline align-top"><th scope="row" className="py-3 font-normal">{a}</th><td className="py-3 pl-4 font-medium tabular-nums text-ink">{b}</td></tr>)}</tbody></table>}
              {p.items && <ul className="grid list-disc gap-2 pl-5 marker:text-brand">{p.items.map((x) => <li key={x}>{x}</li>)}</ul>}
            </div>
          </section>
        ))}
        <FaqList faq={g.faq} />
        {["transfert-aeroport-booking","taxi-aeroport","taxi-gare","retrouver-son-chauffeur-aeroport"].includes(g.slug) && <AirportInterestLinks current={path}/>}
        <GuideLinks guides={others} title="À lire aussi" />
        <Sources sources={g.sources} checked={g.checked} />
      </article>
    </main>
  );
}
