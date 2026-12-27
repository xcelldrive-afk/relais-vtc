import type { Metadata } from "next";
import { PassengerHome } from "@/components/passenger-home";
import { HOME_FAQ } from "@/lib/home-content";
import { hasFullApp } from "@/lib/pilot-config";
import { faqSchema, graph, organization, publicOrigin, publicPage, website } from "@/lib/seo";

const title = "Relais VTC : réserver un chauffeur VTC, prix affiché";
export const metadata: Metadata = {
  ...publicPage({ title, path: "/", description: "Réservez un chauffeur VTC à Nantes, vers l’aéroport, la gare ou une autre adresse. Le prix s’affiche avant votre demande et le chauffeur vous confirme la course." }),
  title: { absolute: title },
};

export default function Home() {
  const origin = publicOrigin();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: graph(organization(origin), website(origin), faqSchema(HOME_FAQ)) }} />
      <PassengerHome full={hasFullApp(process.env)} />
    </>
  );
}
