import Link from "next/link";
import { Chevron } from "@/components/icons";
import { tripPath, type Trip } from "@/lib/trips";

/** Trajets expliqués, depuis une page de région ou de département. */
export function TripLinks({ trips }: { trips: Trip[] }) {
  return (
    <ul className="grid gap-x-14 border-t border-line sm:grid-cols-2">
      {trips.map((t) => <li key={t.slug} className="border-b border-line"><Link href={tripPath(t.slug)} prefetch={false} className="epure-ligne flex min-h-16 items-center gap-3 rounded-xl px-3 py-2"><span className="min-w-0 flex-1 font-medium">{t.title}</span><Chevron /></Link></li>)}
    </ul>
  );
}
