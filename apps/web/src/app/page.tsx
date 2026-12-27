import { toParisLocal } from "@relais/shared";
import type { Metadata } from "next";
import { PassengerHome } from "@/components/passenger-home";
import { getDirectory } from "@/lib/directory";
import { HOME_FAQ } from "@/lib/home-content";
import { faqSchema, graph, organization, publicOrigin, publicPage, website } from "@/lib/seo";

// Le nombre de chauffeurs et les dates suivent la réalité, à dix minutes près, sans interroger la base à chaque visite.
export const revalidate = 600;

const title = "Relais VTC : réserver un VTC en France, gares et aéroports";
export const metadata: Metadata = {
  ...publicPage({ title, path: "/", description: "Réservez un chauffeur VTC vers un aéroport, une gare ou un événement. Treize régions, des chauffeurs indépendants vérifiés, le prix affiché avant votre demande." }),
  title: { absolute: title },
};

/** Sans base à la construction (tests), la page naît sans chauffeur. En ligne, une panne garde la dernière page juste au lieu d'annoncer zéro. */
const directory = () => getDirectory().catch((error: unknown) => { if (process.env.NEXT_PHASE === "phase-production-build") return []; throw error; });

export default async function Home() {
  const origin = publicOrigin(), drivers = await directory();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: graph(organization(origin), website(origin), faqSchema(HOME_FAQ)) }} />
      <PassengerHome drivers={drivers} today={toParisLocal(new Date()).slice(0, 10)} />
    </>
  );
}
