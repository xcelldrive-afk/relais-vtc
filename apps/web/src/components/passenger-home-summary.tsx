import Link from "next/link";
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

function Route({item}:{item:Item}){
 return <div className="relative grid gap-4 rounded-2xl bg-surface p-4">
  <span aria-hidden="true" className="absolute bottom-10 left-[21px] top-8 w-px bg-brand/35"/>
  <div className="relative flex min-w-0 items-start gap-3"><span aria-hidden="true" className="mt-1 size-3 shrink-0 rounded-full border-2 border-brand bg-raised"/><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Départ</p><p className="break-words font-bold">{item.pickup}</p></div></div>
  <div className="relative flex min-w-0 items-start gap-3"><span aria-hidden="true" className="mt-1 size-3 shrink-0 rounded-sm bg-brand"/><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Arrivée</p><p className="break-words font-bold">{item.dropoff}</p></div></div>
 </div>;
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
 return <section aria-labelledby="passenger-overview-title" className="relais-reveal grid min-w-0 gap-3">
   <h2 id="passenger-overview-title" className="font-display text-xl font-bold">Vos trajets</h2>
   {item?<article className="grid min-w-0 gap-3 rounded-3xl border border-line bg-raised p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-widest text-muted">{inProgress?"Course en cours":"Prochaine course"}</p><p className="mt-1 font-display text-xl font-bold first-letter:uppercase">{dayLabel(item.pickupAt)} · {timeLabel(item.pickupAt)}</p></div><p className="w-fit rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">{statusFor(item,payment)}</p></div>
      <Route item={item}/>
      <p className="text-xs text-muted">Dossier {item.reference}{item.networkPending?" · Chauffeur à confirmer":""}</p>
      {item.networkPending&&<p className="text-sm text-muted">Votre référent recherche un collègue disponible. Aucune attribution n’est encore confirmée.</p>}
      {action&&<Link prefetch={false} href={action.href} className="relais-action min-h-12 content-center rounded-xl bg-brand px-4 text-center font-bold text-brand-ink">{action.label}</Link>}
      {!inProgress&&compare&&action?.href!==compare&&<Link prefetch={false} href={compare} className="min-h-11 content-center text-center text-sm font-semibold text-brand underline">Voir les propositions réseau</Link>}
    </article>:<div className="grid gap-2 rounded-3xl border border-line bg-raised p-5"><p className="font-semibold">{history.counts.upcoming===0?"Aucune course à venir":"Consultez vos demandes en cours"}</p><p className="text-sm text-muted">{history.counts.upcoming===0?"Vous pourrez retrouver vos trajets passés et réserver à nouveau.":"Les détails sont disponibles dans vos réservations."}</p></div>}
   <nav aria-label="Mes réservations et mon historique" className="grid grid-cols-2 gap-2">
     <Link href={historyHref+"?vue=upcoming"} prefetch={false} className="relais-action grid min-w-0 gap-1 rounded-2xl border border-line bg-raised p-4"><span className="text-xs font-semibold text-muted">À venir</span><strong className="font-display text-3xl tabular-nums text-brand">{history.counts.upcoming}</strong><span className="text-xs font-semibold text-brand">Voir mes demandes →</span></Link>
     <Link href={historyHref+"?vue=past"} prefetch={false} className="relais-action grid min-w-0 gap-1 rounded-2xl border border-line bg-raised p-4"><span className="text-xs font-semibold text-muted">Historique</span><strong className="font-display text-3xl tabular-nums text-brand">{history.counts.past}</strong><span className="text-xs font-semibold text-brand">Retrouver mes trajets →</span></Link>
   </nav>
 </section>;
}
