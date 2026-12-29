import { Back, btn, RouteLine, Tabs } from "@/components/ui";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound,redirect } from "next/navigation";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { passengerIdentity } from "@/lib/passenger-identity";
import { passengerBookings,passengerBookingView,passengerBookingPage,PASSENGER_PAGE_SIZE,type PassengerView } from "@/lib/passenger-bookings";
import { isPilotCheckoutEnabled } from "@/lib/payments/pilot-checkout";
import { pilotPaymentStates } from "@/lib/payments/required-payment-server";
import { paymentLabel, paymentBlocksDeparture } from "@/lib/payments/required-payment";
import { hasFullApp } from "@/lib/pilot-config";
import { invoicesReady } from "@/lib/documents/ride-invoice";
import { dayLabel,timeLabel,STATUS_LABELS } from "@/lib/booking-labels";

export const metadata:Metadata={title:"Mes réservations",robots:{index:false,follow:false},referrer:"no-referrer"};
const views=[["upcoming","À venir"],["past","Historique"]] as const;
const href=(view:PassengerView,page=1)=>`/passager/courses?vue=${view}${page>1?`&page=${page}`:""}`;
export default async function PassengerRidesPage({searchParams}:{searchParams:Promise<{vue?:string;page?:string;serie?:string}>}){
  await connection();
  if(!hasFullApp(process.env))notFound();
  const identity=passengerIdentity(await getCurrentUser());
  if(!identity)redirect("/passager");
  const params=await searchParams;
  const view=passengerBookingView(params.vue),page=passengerBookingPage(params.page);
  const data=await passengerBookings(identity.id,view,page).catch(()=>null);
  const payments=await pilotPaymentStates(identity.id,data?.items.map(i=>i.reference)??[]);
  const invoices=view==="past"?await invoicesReady(data?.items.map(i=>i.trackingHref?.split("/").at(-1)??null)??[]):new Set<string>();
  const series=/^(\d{1,2})-(\d{1,2})$/.exec(typeof params.serie==="string"?params.serie:""),made=series?Number(series[1]):0,sure=series?Math.min(Number(series[2]),made):0;
  const maxPage=data?Math.max(1,Math.ceil(data.counts[view]/PASSENGER_PAGE_SIZE)):1;
  return <main className="mx-auto grid w-full max-w-3xl gap-5 px-5 py-8">
    <Back href="/passager">Mon espace passager</Back>
    <header className="grid min-w-0 gap-2">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Mes réservations</h1>
      <p className="max-w-prose text-muted">Les demandes envoyées depuis votre compte, même si vous avez changé de chauffeur.</p>
    </header>
    {made>0&&made<=12&&<p role="status" className="rounded-2xl bg-brand-soft p-4 text-sm">{made===1?"Votre course est enregistrée":`Vos ${made} courses sont enregistrées`}. {sure===made?(made===1?"Elle est confirmée.":"Toutes sont confirmées."):sure===0?"Le chauffeur vous répond.":`${sure} ${sure>1?"sont confirmées":"est confirmée"}, le chauffeur vous répond pour ${made-sure===1?"la dernière":"les autres"}.`}</p>}
    <Link href="/reserver" className={btn.primary}><Icon name="plus"/>Réserver un trajet</Link>
    {!data?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Historique indisponible. Réessayez plus tard.</p>:<>
      <Tabs label="Vues de mes réservations" items={views.map(([key,label])=>({href:href(key),name:label,count:data.counts[key],active:key===view}))}/>
      {data.items.length===0?<p className="rounded-2xl border border-line bg-raised p-5 text-muted">{page>maxPage?"Cette page est vide.":view==="upcoming"?"Aucune demande à venir depuis votre compte.":"Aucune demande passée depuis votre compte."}</p>:
        <ul className="grid gap-3">{data.items.map(item=><li key={item.reference} className="grid gap-4 rounded-2xl border border-line bg-raised p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><strong className="font-display text-xl font-medium"><span className="tabular-nums">{timeLabel(item.pickupAt)}</span> <span className="text-base font-normal text-muted">{dayLabel(item.pickupAt)}</span></strong><span className="rounded-lg bg-brand-soft px-2.5 py-1 text-sm font-medium text-brand">{item.replacementReference?"Dossier remplacé":item.networkPending?"Recherche de chauffeur":payments[item.reference]&&["confirmed","accepted"].includes(item.status)&&paymentBlocksDeparture(payments[item.reference]!)?paymentLabel(payments[item.reference]!):item.status==="draft"?"Demande reçue":STATUS_LABELS[item.status]??"État à vérifier"}</span></div>
          <RouteLine from={item.pickup} to={item.dropoff}/>
          <p className="text-sm text-muted">{item.company}{item.networkRequested?", réseau demandé":""}, dossier {item.reference}</p>
          {item.replacementReference&&<p className="rounded-xl bg-brand-soft p-3 text-sm">Nouveau dossier : <strong>{item.replacementReference}</strong></p>}
          {item.networkRequested&&<Link href={`/passager/courses/comparaison?reference=${encodeURIComponent(item.reference)}`} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-raised px-3 font-semibold text-brand">{item.replacementReference?"Voir le remplacement":"Comparer les propositions"}</Link>}
          {payments[item.reference]==="paid"&&<p className="text-sm font-semibold text-brand">Règlement de test validé</p>}
          {isPilotCheckoutEnabled(process.env)&&item.status==="accepted"&&!item.replacementReference&&<Link href={`/passager/courses/paiement?reference=${encodeURIComponent(item.reference)}`} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 font-semibold text-brand">{payments[item.reference]==="paid"?"Voir le règlement":payments[item.reference]==="required"?"Valider par paiement de test":"Règlement de test"}</Link>}
          {view==="past"&&item.status==="completed"&&!item.replacementReference&&/^RV-\d{4}-\d{6}$/.test(item.reference)&&<div className="grid gap-2 sm:grid-cols-2">
            <Link prefetch={false} href={`/passager/courses/reprendre?reference=${encodeURIComponent(item.reference)}&page=${page}`} className="relais-action inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-3 text-center text-sm font-bold text-brand-ink">Réserver à nouveau</Link>
            <Link prefetch={false} href={`/passager/courses/reprendre?reference=${encodeURIComponent(item.reference)}&page=${page}&sens=retour`} className="relais-action inline-flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 text-center text-sm font-semibold text-brand">Réserver le retour</Link>
            <div className="grid gap-1 rounded-xl border border-line p-3 sm:col-span-2">
              <a href={`/passager/courses/recapitulatif?reference=${encodeURIComponent(item.reference)}&page=${page}`} download rel="noreferrer" className="relais-action inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line px-3 text-center text-sm font-semibold text-brand">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
                Télécharger le récapitulatif PDF
              </a>
              <p className="text-center text-xs text-muted">Le récapitulatif est informatif, ce n’est pas une facture.</p>
            </div>
          </div>}
          {item.trackingHref&&invoices.has(item.trackingHref.split("/").at(-1)!)&&<a href={`${item.trackingHref}/facture`} className={btn.primary}>Télécharger la facture (PDF)</a>}
          {item.trackingHref&&!item.replacementReference&&<Link href={item.trackingHref} className={view==="upcoming"?btn.primary:btn.secondary}>{view==="past"?"Revoir cette course":"Suivre cette course"}</Link>}
          <div className="flex flex-wrap justify-center gap-x-6 empty:hidden">{!item.networkRequested&&!item.replacementReference&&["confirmed","accepted","completed"].includes(item.status)&&/^RV-\d{4}-\d{6}$/.test(item.reference)&&<Link prefetch={false} href={`/passager/courses/repeter?reference=${encodeURIComponent(item.reference)}`} className={btn.quiet}>Répéter chaque semaine</Link>}{view==="upcoming"&&!item.replacementReference&&["draft","quoted","confirmed","accepted"].includes(item.status)&&item.pickupAt.getTime()>Date.now()&&/^RV-\d{4}-\d{6}$/.test(item.reference)&&<Link prefetch={false} href={`/passager/courses/gestion?reference=${encodeURIComponent(item.reference)}`} className={btn.quiet}>Modifier ou annuler</Link>}</div>
        </li>)}</ul>}
      {(page>1||page<maxPage)&&<nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-2">{page>1?<Link href={href(view,page-1)} className="min-h-11 content-center text-brand underline">Précédente</Link>:<span/>}<span className="text-sm text-muted">Page {page} / {maxPage}</span>{page<maxPage&&<Link href={href(view,page+1)} className="min-h-11 content-center text-brand underline">Suivante</Link>}</nav>}
      <p className="text-xs text-muted">Une demande reçue n’est pas encore une réservation confirmée. Seules les demandes envoyées depuis ce compte apparaissent ici. Les courses saisies séparément par le chauffeur ne sont pas automatiquement partagées.</p>
    </>}
  </main>;
}
