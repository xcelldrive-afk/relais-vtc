import Link from "next/link";
import {group,RouteLine,Row} from "./ui";
import {dayLabel,timeLabel,STATUS_LABELS} from "@/lib/booking-labels";
import type {passengerBookings} from "@/lib/passenger-bookings";
import {paymentBlocksDeparture,paymentLabel,type PaymentStatus} from "@/lib/payments/required-payment";

type History=Awaited<ReturnType<typeof passengerBookings>>;
type Item=History["items"][number];
const active=new Set(["en_route","arrived","on_board"]);
const pending=new Set(["draft","quoted","confirmed","accepted"]);
const referenceOk=(ref:string)=>/^RV-\d{4}-\d{6}$/.test(ref);

/** Une course en mouvement passe avant une simple demande à venir.
 * Ne jamais afficher une course close/remplacée comme prochaine course. */
export function selectPassengerSpotlight(items:Item[]):Item|null{
 const candidates=items.filter(i=>!i.replacementReference&&referenceOk(i.reference)&&Number.isFinite(i.pickupAt.getTime())&&(active.has(i.status)||pending.has(i.status)));
 return [...candidates].sort((a,b)=>Number(active.has(b.status))-Number(active.has(a.status))||a.pickupAt.getTime()-b.pickupAt.getTime()||a.reference.localeCompare(b.reference))[0]??null;
}

function statusFor(item:Item,payment?:PaymentStatus){
 if(active.has(item.status))return STATUS_LABELS[item.status]??"État à vérifier";
 if(item.networkPending)return "Recherche de chauffeur";
 if(["accepted","confirmed"].includes(item.status)){
   const state=payment??"unavailable";
   if(paymentBlocksDeparture(state))return paymentLabel(state);
   return item.status==="confirmed"?"Course confirmée":"Course acceptée";
 }
 return item.status==="draft"?"Demande reçue":STATUS_LABELS[item.status]??"État à vérifier";
}

export function PassengerHomeSummary({history,spotlight,payment,checkoutEnabled}:{history:History|null;spotlight:Item|null;payment?:PaymentStatus;checkoutEnabled:boolean}){
 const historyHref="/passager/courses";
 if(!history)return <section aria-label="Mes réservations" className="grid gap-3 rounded-3xl border border-line bg-raised p-5"><p role="status" className="font-semibold">Réservations momentanément indisponibles.</p><p className="text-sm text-muted">Réessayez plus tard, sans envoyer une deuxième demande.</p><Link href={historyHref} className="min-h-12 content-center rounded-xl border border-brand px-3 text-center font-semibold text-brand">Ouvrir mes réservations</Link></section>;
 const item=spotlight;
 const inProgress=item&&active.has(item.status);
 const tracking=item?.trackingHref&&/^\/suivi\/[A-Za-z0-9_-]{24}$/.test(item.trackingHref)?item.trackingHref:null;
 const compare=item?.networkRequested?`/passager/courses/comparaison?reference=${encodeURIComponent(item.reference)}`:null;
 const checkout=item&&checkoutEnabled&&item.status==="accepted"&&payment&&paymentBlocksDeparture(payment)?`/passager/courses/paiement?reference=${encodeURIComponent(item.reference)}`:null;
 const action=item?inProgress&&tracking?{href:tracking,label:"Suivre cette course"}:item.networkPending&&compare?{href:compare,label:"Voir les propositions"}:checkout?{href:checkout,label:"Vérifier le règlement de test"}:tracking?{href:tracking,label:"Suivre cette course"}:compare?{href:compare,label:"Voir les propositions"}:{href:historyHref,label:"Voir ma demande"}:null;
 return <section aria-labelledby="passenger-overview-title" className="grid min-w-0 grid-cols-1 gap-6">
   <h2 id="passenger-overview-title" className="sr-only">Vos trajets</h2>
   {item?<article className="grid min-w-0 gap-6 rounded-3xl bg-deep p-5 text-surface sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-display font-medium text-mist">{inProgress?"Course en cours":"Prochaine course"}</p><p className="text-sm text-mist">{statusFor(item,payment)}</p></div>
      <p className="flex flex-wrap items-baseline gap-x-4"><span className="font-display text-6xl font-medium leading-none tracking-tight tabular-nums">{timeLabel(item.pickupAt)}</span><span className="text-lg text-mist">{dayLabel(item.pickupAt)}</span></p>
      <RouteLine from={item.pickup} to={item.dropoff} dark large/>
      {item.networkPending&&<p className="text-sm text-mist">Votre référent recherche un collègue disponible. Aucune attribution n’est encore confirmée.</p>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
       {action&&<Link prefetch={false} href={action.href} className="relais-action inline-flex min-h-14 grow items-center justify-center rounded-xl bg-mint px-6 text-center font-semibold text-deep focus-visible:outline-white sm:grow-0">{action.label}</Link>}
       {!inProgress&&compare&&action?.href!==compare&&<Link prefetch={false} href={compare} className="inline-flex min-h-11 items-center font-medium text-mist hover:text-white focus-visible:outline-white">Voir les propositions réseau</Link>}
      </div>
      <p className="text-xs text-mist">Dossier {item.reference}{item.networkPending?", chauffeur à confirmer":""}</p>
    </article>:<div><p className="text-xl">{history.counts.upcoming===0?"Aucune course à venir":"Consultez vos demandes en cours"}</p><p className="mt-1 text-muted">{history.counts.upcoming===0?"Vous pourrez retrouver vos trajets passés et réserver à nouveau.":"Les détails sont disponibles dans vos réservations."}</p></div>}
   <nav aria-label="Mes réservations et mon historique" className={group}>
     <Row href={historyHref+"?vue=upcoming"} prefetch={false} end={<span className="font-display text-lg font-medium tabular-nums">{history.counts.upcoming}</span>}>Trajets à venir</Row>
     <Row href={historyHref+"?vue=past"} prefetch={false} end={<span className="font-display text-lg font-medium tabular-nums">{history.counts.past}</span>}>Historique</Row>
   </nav>
 </section>;
}
