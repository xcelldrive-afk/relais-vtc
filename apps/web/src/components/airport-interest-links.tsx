import Link from "next/link";
import { AIRPORT_TRANSFERS, HOTEL_TRANSFERS, NANTES_HOTEL_TRANSFERS, BOOKING_HOTEL_GUIDE } from "@/lib/airport-transfers";
import { Chevron, IconBadge, type IconName } from "./icons";

const cards: { href: string; title: string; detail: string; icon: IconName }[] = [
  { href: AIRPORT_TRANSFERS, title: "Transfert aéroport", detail: "Choisir l'aéroport et préparer un aller ou un retour.", icon: "plane" },
  { href: HOTEL_TRANSFERS, title: "Aéroport ↔ hôtel", detail: "Adresse de l'hôtel, bagages et horaires du vol.", icon: "hotel" },
  { href: NANTES_HOTEL_TRANSFERS, title: "Nantes Atlantique ↔ hôtel", detail: "Préparer une arrivée dans la métropole ou vers la côte.", icon: "route" },
  { href: "/guides/taxi-aeroport", title: "Taxi aéroport ou VTC ?", detail: "Comparer taxi, navette et chauffeur réservé.", icon: "rides" },
  { href: "/guides/taxi-gare", title: "Taxi gare ou VTC ?", detail: "Préparer le transfert après votre train.", icon: "train" },
  { href: BOOKING_HOTEL_GUIDE, title: "Hôtel réservé sur Booking.com ?", detail: "Le trajet se réserve à part, auprès du chauffeur.", icon: "document" },
];

export function AirportInterestLinks({ current }: { current?: string }) {
  return <nav aria-label="Transferts aéroport et hôtels" className="grid gap-3 sm:grid-cols-2">
    {cards.filter(c => c.href !== current).map(c => <Link key={c.href} href={c.href} className="relais-visual-link epure-ligne flex min-h-24 min-w-0 items-center gap-3 rounded-2xl border border-line bg-raised p-4 hover:border-brand/40 hover:bg-sunken sm:gap-4 sm:p-5">
      <IconBadge name={c.icon} />
      <span className="min-w-0 flex-1"><span className="block font-semibold leading-tight">{c.title}</span><span className="mt-1 block text-sm leading-relaxed text-muted">{c.detail}</span></span><Chevron />
    </Link>)}
  </nav>;
}
