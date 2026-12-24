import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound,redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { passengerIdentity } from "@/lib/passenger-identity";
import { passengerBookings,passengerBookingView,passengerBookingPage,PASSENGER_PAGE_SIZE,type PassengerView } from "@/lib/passenger-bookings";
import { isPilotCheckoutEnabled } from "@/lib/payments/pilot-checkout";
import { pilotPaymentStates } from "@/lib/payments/required-payment-server";
import { paymentLabel, paymentBlocksDeparture } from "@/lib/payments/required-payment";
import { isDriverPilot } from "@/lib/pilot-config";
import { dayLabel,timeLabel,STATUS_LABELS } from "@/lib/booking-labels";

export const metadata:Metadata={title:"Mes réservations",robots:{index:false,follow:false},referrer:"no-referrer"};
const views=[["upcoming","À venir"],["past","Historique"]] as const;
const href=(view:PassengerView,page=1)=>`/passager/courses?vue=${view}${page>1?`&page=${page}`:""}`;
export default async function PassengerRidesPage({searchParams}:{searchParams:Promise<{vue?:string;page?:string}>}){
  await connection();
  if(!isDriverPilot(process.env))notFound();
  const identity=passengerIdentity(await getCurrentUser());
  if(!identity)redirect("/passager");
  const params=await searchParams;
  const view=passengerBookingView(params.vue),page=passengerBookingPage(params.page);
  const data=await passengerBookings(identity.id,view,page).catch(()=>null);
  const payments=await pilotPaymentStates(identity.id,data?.items.map(i=>i.reference)??[]);
  const maxPage=data?Math.max(1,Math.ceil(data.counts[view]/PASSENGER_PAGE_SIZE)):1;
  return <main className="mx-auto grid w-full max-w-3xl gap-5 px-5 py-8">
    <Link href="/passager" className="inline-flex min-h-11 items-center font-semibold text-brand underline">← Mon espace passager</Link>
    <header className="grid gap-2 rounded-3xl bg-ink px-5 py-6 text-surface">
      <p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Espace passager · Pilote</p>
      <h1 className="font-display text-3xl font-bold">Mes réservations</h1>
      <p className="text-sm opacity-90">Retrouve les demandes envoyées depuis ton compte vérifié, même après un changement de chauffeur rattaché.</p>
    </header>
    <Link href="/reserver" className="relais-action flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">Nouvelle réservation →</Link>
    {!data?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Historique indisponible. Réessaie plus tard.</p>:<>
      <nav aria-label="Vues de mes réservations" className="grid grid-cols-2 gap-2">
        {views.map(([key,label])=><Link key={key} href={href(key)} aria-current={key===view?"page":undefined} className={`grid min-h-20 content-center gap-1 rounded-2xl border px-4 py-2 ${key===view?"border-brand bg-brand-soft text-brand":"border-line bg-raised"}`}><span className="font-semibold">{label}</span><strong className="font-display text-2xl tabular-nums">{data.counts[key]}</strong></Link>)}
      </nav>
      {data.items.length===0?<p className="rounded-2xl border border-line bg-raised p-5 text-muted">{page>maxPage?"Cette page est vide.":view==="upcoming"?"Aucune demande à venir depuis ton compte.":"Aucune demande passée depuis ton compte."}</p>:
        <ul className="grid gap-3">{data.items.map(item=><li key={item.reference} className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><strong className="font-display">{dayLabel(item.pickupAt)} · {timeLabel(item.pickupAt)}</strong><span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">{item.replacementReference?"Dossier remplacé":item.networkPending?"Recherche de chauffeur":payments[item.reference]&&["confirmed","accepted"].includes(item.status)&&paymentBlocksDeparture(payments[item.reference]!)?paymentLabel(payments[item.reference]!):item.status==="draft"?"Demande reçue":STATUS_LABELS[item.status]??"État à vérifier"}</span></div>
          <div className="grid gap-1 text-sm"><strong className="break-words">{item.pickup}</strong><span className="text-muted break-words">→ {item.dropoff}</span><p className="text-xs text-muted">{item.reference} · {item.company}{item.networkRequested?" · Réseau demandé":""}</p></div>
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
              <p className="text-center text-xs text-muted">Document informatif du pilote, ni facture ni preuve de paiement.</p>
            </div>
          </div>}
          {view==="upcoming"&&!item.replacementReference&&["draft","quoted","confirmed","accepted"].includes(item.status)&&item.pickupAt.getTime()>Date.now()&&/^RV-\d{4}-\d{6}$/.test(item.reference)&&<Link prefetch={false} href={`/passager/courses/gestion?reference=${encodeURIComponent(item.reference)}`} className="min-h-12 content-center rounded-xl border border-line px-3 text-center text-sm font-semibold text-brand">Modifier ou annuler</Link>}
          {item.trackingHref&&!item.replacementReference&&<Link href={item.trackingHref} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-3 font-semibold text-brand-ink">Voir ma demande et le suivi</Link>}
        </li>)}</ul>}
      {(page>1||page<maxPage)&&<nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-2">{page>1?<Link href={href(view,page-1)} className="min-h-11 content-center text-brand underline">Précédente</Link>:<span/>}<span className="text-sm text-muted">Page {page} / {maxPage}</span>{page<maxPage&&<Link href={href(view,page+1)} className="min-h-11 content-center text-brand underline">Suivante</Link>}</nav>}
      <p className="text-xs text-muted">Une demande reçue n’est pas encore une réservation confirmée. Seules les demandes envoyées depuis ce compte après activation du pilote apparaissent ici. Les courses saisies séparément par le chauffeur ne sont pas automatiquement partagées.</p>
    </>}
  </main>;
}
