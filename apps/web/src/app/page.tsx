import { toParisLocal } from "@relais/shared";
import type { Metadata } from "next";
import { PassengerHome } from "@/components/passenger-home";
import { getStaticDirectory } from "@/lib/directory";
import { HOME_FAQ } from "@/lib/home-content";
import { faqSchema, graph, organization, publicOrigin, publicPage, website } from "@/lib/seo";

// Le nombre de chauffeurs et les dates suivent la réalité, à dix minutes près, sans interroger la base à chaque visite.
export const revalidate = 600;

const title = "Relais VTC : chauffeurs VTC en France, région par région";
export const metadata: Metadata = {
  ...publicPage({ title, path: "/", description: "Gares, aéroports et événements de 13 régions et 96 départements : voyez où un chauffeur VTC indépendant est réservable, et le prix avant votre demande." }),
  title: { absolute: title },
};

export default async function Home() {
  const origin = publicOrigin(), drivers = await getStaticDirectory();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: graph(organization(origin), website(origin), faqSchema(HOME_FAQ)) }} />
      <PassengerHome drivers={drivers} today={toParisLocal(new Date()).slice(0, 10)} />
    </>
  );
}
