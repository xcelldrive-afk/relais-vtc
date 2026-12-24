import Link from "next/link";
import {btn,RouteLine} from "./ui";
import {dayLabel} from "@/lib/booking-labels";
import type {selectRepeatSpotlight} from "@/lib/passenger-repeat";
type Recent=NonNullable<ReturnType<typeof selectRepeatSpotlight>>;
export function PassengerRepeatCard({ride}:{ride:Recent}){
 return <section aria-labelledby="recent-ride" className="grid min-w-0 gap-4">
  <div><h2 id="recent-ride" className="text-xl">Refaire votre dernier trajet</h2><p className="text-sm text-muted"><span className="inline-block first-letter:uppercase">{dayLabel(ride.pickupAt)}</span></p></div>
  <div className="grid gap-5 rounded-2xl border border-line bg-raised p-5">
   <RouteLine from={ride.pickup} to={ride.dropoff}/>
   <div className="grid gap-2 sm:grid-cols-2"><Link prefetch={false} href={ride.outboundHref} className={btn.secondary}>Réserver à nouveau</Link><Link prefetch={false} href={ride.returnHref} className={btn.secondary}>Réserver le retour</Link></div>
   <p className="text-sm text-muted">Les adresses sont reprises. Vous choisissez la date et confirmez le nouveau prix.</p>
  </div>
 </section>;
}
