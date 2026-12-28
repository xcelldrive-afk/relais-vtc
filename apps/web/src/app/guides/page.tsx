import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Chevron } from "@/components/icons";
import { SceneHero } from "@/components/scene-hero";
import { GUIDES, GUIDES_PATH, guidePath } from "@/lib/guides";
import { isApproved } from "@/lib/local-content";
import { breadcrumbs, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";

const crumbs = [{ name: "France", path: "/" }, { name: "Guides", path: GUIDES_PATH }], title = "Guides : taxi, VTC, Uber ou chauffeur privé";
export const metadata: Metadata = publicPage({ title, path: GUIDES_PATH, approved: isApproved(GUIDES_PATH), description: "Taxi, VTC, Uber ou chauffeur privé : prix, aéroport, réservation, retard, bagages. Des réponses directes, avec leurs sources et leur date de relecture." });

export default function GuidesPage() {
  const origin = publicOrigin();
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: pageGraph(origin, webPage(origin, { path: GUIDES_PATH, name: title, type: "CollectionPage" }), breadcrumbs(origin, crumbs)) }} />
      <Breadcrumbs items={crumbs} />
      <SceneHero compact title="Vos questions, réponses courtes." lead="La réponse d’abord, le détail ensuite, et la source officielle quand il y en a une." />
      <ul className="mx-auto w-full max-w-4xl divide-y divide-line border-y border-line px-5">
        {GUIDES.map((g) => (
          <li key={g.slug}><Link href={guidePath(g.slug)} className="epure-ligne flex items-center gap-5 rounded-2xl px-3 py-6">
            <span className="min-w-0 flex-1"><span className="block text-xl font-semibold tracking-tight">{g.title}</span><span className="mt-1.5 block leading-relaxed text-muted">{g.answer.split(". ")[0]!.replace(/\.$/, "")}.</span></span><Chevron />
          </Link></li>
        ))}
      </ul>
    </main>
  );
}
