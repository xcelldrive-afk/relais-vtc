import Link from "next/link";
import { AIRPORT_TRANSFERS, HOTEL_TRANSFERS, NANTES_HOTEL_TRANSFERS, BOOKING_HOTEL_GUIDE } from "@/lib/airport-transfers";
import { Chevron, Icon, type IconName } from "./icons";

const cards: { href: string; title: string; detail: string; icon: IconName }[] = [
  { href: AIRPORT_TRANSFERS, title: "Transfert aéroport", detail: "Choisir l'aéroport et préparer un aller ou un retour.", icon: "plane" },
  { href: HOTEL_TRANSFERS, title: "Aéroport ↔ hôtel", detail: "Adresse de l'hôtel, bagages et horaires du vol.", icon: "pin" },
  { href: NANTES_HOTEL_TRANSFERS, title: "Nantes Atlantique ↔ hôtel", detail: "Préparer une arrivée dans la métropole ou vers la côte.", icon: "route" },
  { href: "/guides/taxi-aeroport", title: "Taxi aéroport ou VTC ?", detail: "Comparer taxi, navette et chauffeur réservé.", icon: "plane" },
  { href: "/guides/taxi-gare", title: "Taxi gare ou VTC ?", detail: "Préparer le transfert après votre train.", icon: "route" },
  { href: BOOKING_HOTEL_GUIDE, title: "Hôtel réservé sur Booking.com ?", detail: "Préparer séparément son transfert, sans confusion de réservation.", icon: "check" },
];

export function AirportInterestLinks({ current }: { current?: string }) {
  return <nav aria-label="Transferts aéroport et hôtels" className="grid gap-3 sm:grid-cols-2">
    {cards.filter(c => c.href !== current).map(c => <Link key={c.href} href={c.href} className="epure-ligne flex min-h-24 items-center gap-4 rounded-2xl border border-line bg-raised p-4 hover:bg-sunken sm:p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Icon name={c.icon} className="size-6" /></span>
      <span className="min-w-0 flex-1"><span className="block font-semibold leading-tight">{c.title}</span><span className="mt-1 block text-sm leading-relaxed text-muted">{c.detail}</span></span><Chevron />
    </Link>)}
  </nav>;
}
