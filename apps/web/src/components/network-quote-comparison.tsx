import {formatEuros,formatParis} from "@relais/shared";
import type {NetworkQuoteComparison as Comparison} from "@/lib/network-quotes";
const labels={none:"Aucun tour ouvert",open:"Comparaison en cours",expired:"Tour expiré",stale:"Demande modifiée",closed:"Tour clôturé"} as const;
export function NetworkQuoteComparison({data}:{data:Comparison}){
 return <section className="grid gap-3 rounded-[1.5rem] border border-hairline bg-raised p-4 sm:p-5" aria-labelledby="comparaison-reseau">
  <p className="text-xs font-bold uppercase tracking-widest text-brand">Comparaison réseau · Pilote</p>
  <h2 id="comparaison-reseau" className="font-display text-xl font-bold">{labels[data.state]}</h2>
  {data.state==="none"?<p className="text-sm text-muted">La centrale peut solliciter plusieurs chauffeurs qualifiés après validation de la demande et choix de commission.</p>:<>
   <p className="text-sm text-muted">{data.expires_at&&<>Échéance : {formatParis(new Date(data.expires_at))} · </>}{data.commission_bp!==null&&<>Commission référent : {data.commission_bp/100} %.</>}</p>
   <ul className="grid gap-2">
    {data.items.map((item,index)=><li key={index} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sunken p-3"><strong className="min-w-0 break-words">{item.company}</strong>{item.total_cents!==null?<div className="text-right"><p className="font-display text-lg font-bold text-brand">{formatEuros(item.total_cents)} TTC</p><p className="text-xs text-muted">Chauffeur : {item.net_cents===null?"—":formatEuros(item.net_cents)} estimés</p></div>:<span className="text-sm text-muted">{item.answered_at?"Refusée":"En attente"}</span>}</li>)}
   </ul>
   {data.state!=="open"&&<p className="rounded-xl bg-accent-soft p-3 text-sm">Ces indications ne sont plus actives. Une nouvelle comparaison est nécessaire.</p>}
  </>}
  {data.has_final_consent&&<p className="rounded-xl bg-brand-soft p-3 text-sm">Un accord de prix a déjà été donné pour un chauffeur précis. Pour remplacer cette offre, un nouveau choix du passager est nécessaire.</p>}
  <p className="text-xs text-muted">Montants indicatifs, classés par prix. Aucune attribution, modification de prix ni réservation confirmée depuis cette liste.</p>
 </section>;
}
