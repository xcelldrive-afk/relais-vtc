import type {Metadata} from "next";
import {connection} from "next/server";
import {notFound,redirect} from "next/navigation";
import Link from "next/link";
import {formatEuros,formatParis} from "@relais/shared";
import {getCurrentUser} from "@/lib/auth";
import {passengerIdentity} from "@/lib/passenger-identity";
import {NetworkQuoteReviewStatus} from "@/components/network-quote-review";
import {getPassengerPublication,getNetworkQuoteReview} from "@/lib/network-publication";
import {isDriverPilot} from "@/lib/pilot-config";
import {PassengerConfirmQuoteForm} from "./confirm-form";
import {PassengerRepriceForm} from "./reprice-form";
import {PassengerChooseForm} from "./choose-form";
export const metadata:Metadata={title:"Comparer mes trajets",robots:{index:false,follow:false},referrer:"no-referrer"};
const labels={berline:"Berline",premium:"Premium",van:"Van",electrique:"Électrique"};
export default async function PassengerQuoteComparisonPage({searchParams}:{searchParams:Promise<{reference?:string|string[]}>}){
 await connection();if(!isDriverPilot(process.env))notFound();
 const identity=passengerIdentity(await getCurrentUser());if(!identity)redirect("/passager");
 const {reference}=await searchParams;if(typeof reference!=="string"||!/^RV-\d{4}-\d{6}$/.test(reference))notFound();
 const data=await getPassengerPublication(identity.id,reference).catch(()=>undefined);
 if(data===null)notFound();
 const candidateReview=data?.selected_id?await getNetworkQuoteReview(identity.id,reference,"passenger").catch(()=>null):null;
 const review=candidateReview?.invite_id===data?.selected_id?candidateReview:null;
 return <main className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-5 px-4 py-8">
  <Link href="/passager/courses" className="min-h-11 content-center font-semibold text-brand underline">← Mes réservations</Link>
  <header className="relais-reveal rounded-[1.75rem] bg-[#123e3c] p-6 text-[#f3efe0] sm:p-8">
   <p className="text-xs font-bold uppercase tracking-widest text-[#c0ebd2]">Propositions réseau · Pilote</p>
   <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Choisissez votre trajet</h1>
   <p className="mt-3 text-[#d0e8df]">Comparez les propositions sélectionnées par votre chauffeur référent et suivez leur validation jusqu’à l’acceptation du chauffeur.</p>
  </header>
  {!data?<p role="alert" className="rounded-xl bg-accent-soft p-4">La comparaison est momentanément indisponible.</p>:<>
   <section className="grid min-w-0 grid-cols-1 gap-2 rounded-[1.5rem] border border-hairline bg-raised p-5"><p className="text-xs font-bold uppercase tracking-widest text-muted">Votre demande · {data.reference}</p><p className="font-display text-xl font-bold">{formatParis(new Date(data.pickup_at))} · {labels[data.category]}</p><p className="break-words"><span className="text-xs text-muted">Départ · </span><strong>{data.pickup}</strong></p><p className="break-words"><span className="text-xs text-muted">Arrivée · </span><strong>{data.dropoff}</strong></p>{data.expires_at&&<p className="text-xs text-muted">Validité des propositions : {formatParis(new Date(data.expires_at))}.</p>}</section>
   {data.state==="none"?<p className="rounded-2xl bg-raised p-4 text-muted">Votre chauffeur n’a pas encore publié de propositions. Revenez sur cette page plus tard.</p>:null}
   {data.state!=="none"&&data.state!=="open"&&!review?.state.startsWith("offer_")&&<p role="status" className="rounded-xl bg-accent-soft p-4">Ces propositions ne sont plus actives. Votre chauffeur vous indiquera la suite.</p>}
   {review&&<NetworkQuoteReviewStatus review={review}/>}
   {review?.state==="checked"&&review.can_finalize===true&&<PassengerConfirmQuoteForm reference={reference} invite={review.invite_id} cents={review.total_cents}/>}
   {data.state==="open"&&review?.state==="checked"&&review.reprice?.state==="ready"&&review.reprice.new_cents===review.total_cents&&<PassengerRepriceForm reference={reference} invite={review.invite_id} previous={review.reprice.previous_cents} cents={review.reprice.new_cents}/>}
   {data.selected_id&&!review&&<p role="status" className="rounded-xl bg-brand-soft p-4 font-semibold">Votre préférence est enregistrée. Elle ne confirme pas encore la réservation.</p>}
   {data.items.length>0&&<ul className="grid min-w-0 grid-cols-1 gap-3">{data.items.map(item=><li key={item.id} className={`grid min-w-0 grid-cols-1 gap-4 rounded-[1.5rem] border p-5 ${data.selected_id===item.id?"border-brand bg-brand-soft":"border-hairline bg-raised"}`}>
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-muted">Chauffeur du réseau</p><h2 className="break-words font-display text-xl font-bold">{item.company}</h2></div><div className="rounded-xl bg-brand-soft px-3 py-2 text-brand"><p className="text-xs font-semibold">Prix proposé</p><p className="font-display text-2xl font-bold">{formatEuros(item.total_cents)} <span className="text-xs">TTC</span></p></div></div>
    {data.selected_id===item.id?<p className="font-bold text-brand">Proposition choisie</p>:!item.available?<p className="text-sm text-muted">Proposition non disponible</p>:data.state==="open"&&!data.selected_id?<PassengerChooseForm reference={reference} invite={item.id} cents={item.total_cents}/>:null}
   </li>)}</ul>}
   <p className="text-xs text-muted">Les montants sont présentés sans détail des commissions. Aucun paiement ni changement du prix enregistré à cette étape.</p>
  </>}
 </main>;
}
