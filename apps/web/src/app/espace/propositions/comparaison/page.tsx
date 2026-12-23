import {formatEuros,formatParis,OPTION_LABELS,type OptionKind} from "@relais/shared";
import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {connection} from "next/server";
import {isDriverPilot} from "@/lib/pilot-config";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {getNetworkQuoteInvites} from "@/lib/network-quotes";
import {NetworkQuoteReply} from "./quote-form";
export const metadata:Metadata={title:"Demandes de prix réseau",robots:{index:false,follow:false}};
const categories={berline:"Berline",premium:"Premium",van:"Van",electrique:"Électrique"};
export default async function NetworkQuotePage(){
 await connection();if(!isDriverPilot(process.env))notFound();
 const id=await driverIdOrRedirect();
 const invites=await getNetworkQuoteInvites(id).catch(()=>null);
 return <main className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-5 px-4 py-8">
  <Link href="/espace/propositions" className="min-h-11 content-center font-semibold text-brand underline">← Courses proposées</Link>
  <header className="relais-reveal rounded-[1.75rem] bg-[#123e3c] p-6 text-[#f3efe0]"><p className="text-xs font-bold uppercase tracking-widest text-[#c0ebd2]">Réseau · Pilote</p><h1 className="mt-2 font-display text-3xl font-bold">Demandes de prix</h1><p className="mt-2 text-[#d0e8df]">Réponds aux sollicitations qui te sont destinées. Rien n’est attribué tant que la course n’est pas acceptée lors d’une étape distincte.</p></header>
  {invites===null?<p role="alert" className="rounded-xl bg-accent-soft p-4">Comparaison indisponible sur cette préversion.</p>:invites.length===0?<p className="rounded-2xl bg-raised p-5 text-muted">Aucune demande de prix active.</p>:
   <ul className="grid min-w-0 grid-cols-1 gap-4">{invites.map(item=><li key={item.id} className="grid min-w-0 grid-cols-1 gap-3 rounded-[1.5rem] border border-hairline bg-raised p-5">
    <p className="text-xs font-semibold text-muted">{item.reference} · Répondre avant {formatParis(new Date(item.expires_at))}</p>
    <p className="font-display text-xl font-bold">{formatParis(new Date(item.pickup_at))}</p>
    <div className="grid gap-1 rounded-xl bg-sunken p-3"><p className="text-xs font-semibold text-muted">Départ</p><strong className="break-words">{item.pickup}</strong><p className="mt-2 text-xs font-semibold text-muted">Arrivée</p><strong className="break-words">{item.dropoff}</strong></div>
    <p className="text-sm text-muted">{categories[item.category]} · {item.passengers} passager(s) · {item.luggage} bagage(s){item.distance_m!==null&&<> · {(item.distance_m/1000).toFixed(1)} km estimés</>}{item.duration_s!==null&&<> · {Math.ceil(item.duration_s/60)} min estimées</>}</p>
    {Object.keys(item.options).length>0&&<p className="text-sm text-muted">Options : {Object.entries(item.options).map(([k,q])=>`${OPTION_LABELS[k as OptionKind]??k} × ${q}`).join(", ")}</p>}
    <p className="text-sm font-semibold">Commission du référent : {item.commission_bp/100} %</p>
    {item.answered_at?<div className="rounded-xl bg-brand-soft p-3"><p className="font-bold">{item.total_cents===null?"Demande déclinée":`Montant proposé : ${formatEuros(item.total_cents)} TTC`}</p>{item.net_cents!==null&&<p className="text-sm">Montant chauffeur estimé : {formatEuros(item.net_cents)}</p>}</div>:<NetworkQuoteReply id={item.id} commission={item.commission_bp}/>}
   </li>)}</ul>}
 </main>;
}
