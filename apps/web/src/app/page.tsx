import { DEPARTMENTS, toParisLocal } from "@relais/shared";
import type { Metadata } from "next";
import { PassengerHome } from "@/components/passenger-home";
import { getStaticDirectory } from "@/lib/directory";
import { homeFaq } from "@/lib/home-content";
import { ordersOpen } from "@/lib/orders/orders";
import { servedDepartments } from "@/lib/territory";
import { bookingService, faqSchema, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";

// Le nombre de chauffeurs et les dates suivent la réalité, à dix minutes près, sans interroger la base à chaque visite.
export const revalidate = 600;

const title = "Relais VTC : chauffeurs VTC en France, région par région";
export const metadata: Metadata = {
  ...publicPage({ title, path: "/", description: "Gares, aéroports et événements de 13 régions et 96 départements : voyez où un chauffeur VTC indépendant est réservable, et le prix avant votre demande." }),
  title: { absolute: title },
};

export default async function Home() {
  const origin = publicOrigin(), drivers = await getStaticDirectory(), served = servedDepartments(drivers), orders = await ordersOpen();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: pageGraph(origin, webPage(origin, { path: "/", name: title, trail: false }), bookingService(origin, DEPARTMENTS.filter((d) => served.has(d.code)).map((d) => d.name)), faqSchema(homeFaq(orders))) }} />
      <PassengerHome orders={orders} drivers={drivers} today={toParisLocal(new Date()).slice(0, 10)} />
    </>
  );
}
