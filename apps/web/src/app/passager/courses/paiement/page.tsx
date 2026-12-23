import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {notFound,redirect} from "next/navigation";
import {getCurrentUser} from "@/lib/auth";
import {passengerIdentity} from "@/lib/passenger-identity";
import {isPilotCheckoutEnabled,paymentReference,paymentSnapshot} from "@/lib/payments/pilot-checkout";
import {passengerCheckout} from "@/lib/payments/passenger-payment";
import {dayLabel,timeLabel} from "@/lib/booking-labels";
import {formatEuros} from "@relais/shared";
import {CheckoutForm} from "./checkout-form";

export const metadata:Metadata={title:"Paiement de réservation · Test",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function PaymentPage({searchParams}:{searchParams:Promise<{reference?:string;retour?:string;annule?:string}>}){
 await connection();if(!isPilotCheckoutEnabled(process.env))notFound();
 const identity=passengerIdentity(await getCurrentUser());if(!identity)redirect("/connexion?espace=passager");
 const params=await searchParams;if(!paymentReference(params.reference))notFound();
 const data=await passengerCheckout(identity.id,params.reference).catch(()=>null);if(!data)notFound();
 const paid=data.payment_state==="paid",review=data.payment_state==="review_required",pending=data.payment_state==="pending";
 const terminal=data.payment_state==="expired"||data.payment_state==="failed";
 const canRetry=terminal&&data.retryable===true&&data.eligible;
 const canPay=data.eligible&&(data.payment_state==="none"||pending||canRetry)&&paymentSnapshot(data.snapshot)&&typeof data.cents==="number";
 const date=new Date(data.pickup_at);
 return <main className="mx-auto grid max-w-2xl gap-5 px-5 py-8">
  <Link href="/passager/courses" className="inline-flex min-h-11 items-center font-semibold text-brand underline">← Mes réservations</Link>
  <header className="grid gap-3 rounded-3xl bg-ink px-5 py-6 text-surface">
   <p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Relais VTC · Préproduction</p><h1 className="font-display text-3xl font-bold">{paid?"Règlement de test confirmé":"Paiement de votre réservation"}</h1>
   <p className="text-sm opacity-90">{data.reference} · Aucun débit réel. N’utilisez pas les données d’une véritable carte bancaire.</p>
  </header>
  <section className="grid gap-4 rounded-3xl border border-line bg-raised p-5">
   <h2 className="font-display text-xl font-bold">Votre trajet</h2><p className="font-semibold">{dayLabel(date)} · {timeLabel(date)}</p>
   <div className="grid gap-3 border-l-2 border-brand pl-4"><div><p className="text-xs text-muted">Départ</p><strong className="break-words">{data.pickup}</strong></div><div><p className="text-xs text-muted">Destination</p><strong className="break-words">{data.dropoff}</strong></div></div>
   <dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-muted">Passagers</dt><dd className="font-semibold">{data.passengers}</dd></div><div><dt className="text-muted">Bagages</dt><dd className="font-semibold">{data.luggage}</dd></div><div className="col-span-2"><dt className="text-muted">Chauffeur accepté</dt><dd className="font-semibold">{data.driver??"En attente d’attribution"}</dd></div></dl>
   <div className="flex flex-wrap items-end justify-between gap-2 rounded-2xl bg-brand-soft p-4 text-brand"><span className="font-semibold">Total TTC</span><strong className="font-display text-3xl tabular-nums">{data.cents===null?"—":formatEuros(data.cents)}</strong></div>
  </section>
  <section className="grid gap-4 rounded-3xl border border-line bg-raised p-5" aria-live="polite">
   {paid?<p className="font-semibold text-brand">Le règlement fictif a été vérifié par le serveur. Aucun fonds ou commission n’a été transféré.</p>:review?<p role="alert" className="rounded-xl bg-accent-soft p-3">Le dossier a changé ou la fenêtre de règlement a pris fin. Le règlement fictif doit être vérifié; aucune confirmation n’est affichée.</p>:terminal&&!canRetry?<p role="alert">Le règlement de test a échoué ou expiré. Une nouvelle session n’est pas encore autorisée. Contactez l’assistance ou actualisez le dossier.</p>:!canPay?<p>Le paiement de test n’est disponible qu’après acceptation du chauffeur et pour un trajet éligible.</p>:<>
    {(params.retour==="1"||pending)&&<p role="status" className="rounded-xl bg-brand-soft p-3">En attente de la confirmation serveur. Le retour depuis Stripe ne prouve pas un paiement. <Link href={`/passager/courses/paiement?reference=${data.reference}`} className="font-semibold underline">Actualiser</Link></p>}
    {params.annule==="1"&&<p role="status">Vous êtes revenu sans terminer le règlement de test. Vérifiez le dossier avant de reprendre.</p>}
    {canRetry&&<p role="status" className="rounded-xl bg-brand-soft p-3 font-semibold">Nouvelle tentative possible : Stripe a confirmé la clôture du précédent règlement de test.</p>}
    <h2 className="font-display text-xl font-bold">Règlement sécurisé</h2><p className="text-sm text-muted">Vous serez redirigé vers Stripe en mode test. Relais VTC ne reçoit pas vos données de carte.</p>
    <CheckoutForm reference={data.reference} snapshot={data.snapshot!} cents={data.cents!} pending={pending}/>
   </>}
  </section>
  <p className="text-xs text-muted">La validation financière de test est distincte du suivi de course. Aucune facture comptable ni aucun transfert réel n’est créé.</p>
 </main>;
}
