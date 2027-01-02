import {formatEuros} from "@relais/shared";
import type {PassengerPublication} from "@/lib/network-publication";
import {PassengerChooseForm} from "./choose-form";

export function ComparisonOptions({data}:{data:PassengerPublication}){
  // The server's publication state and availability are authoritative. They
  // indicate an option can be chosen, not that a driver accepted the trip.
  const choosing=data.state==="open"&&!data.selected_id;
  const eligible=choosing?data.items.filter(item=>item.available):[];
  const min=eligible.length?Math.min(...eligible.map(item=>item.total_cents)):null;
  const max=eligible.length?Math.max(...eligible.map(item=>item.total_cents)):null;
  const group=(item:PassengerPublication["items"][number])=>
    item.id===data.selected_id?0:choosing&&item.available?1:2;
  const items=[...data.items].sort((a,b)=>group(a)-group(b)||a.total_cents-b.total_cents);
  return <section aria-label="Comparer les prix" className="grid min-w-0 gap-4">
    {choosing&&<div className="grid gap-3 rounded-[1.5rem] border border-line bg-raised p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold">{eligible.length===0?"Aucune proposition disponible":eligible.length===1?"1 proposition disponible":eligible.length+" propositions disponibles"}</h2>
        {min!==null&&max!==null&&<p className="font-semibold text-brand">{formatEuros(min)}{max!==min?" à "+formatEuros(max):""} TTC</p>}
      </div>
      <p className="text-sm text-muted">{eligible.length===0?"Votre chauffeur devra vérifier les possibilités de trajet.":"Les propositions sont classées par prix TTC. Le choix reste soumis à validation et à l’acceptation du chauffeur."}</p>
    </div>}
    {items.length>0&&<ul className="grid min-w-0 list-none gap-3">
      {items.map(item=>{
        const selected=data.selected_id===item.id;
        const selectable=choosing&&item.available;
        const lowest=selectable&&item.total_cents===min;
        const status=selected?"Proposition choisie":data.selected_id?"Proposition non retenue":!selectable?"Proposition non disponible":"";
        return <li key={item.id} className={`grid min-w-0 gap-4 rounded-[1.5rem] border p-5 transition-colors motion-reduce:transition-none ${selected?"border-brand bg-brand-soft":lowest?"border-brand bg-raised":"border-hairline bg-raised"}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-muted">Chauffeur du réseau</p>
              <h3 className="break-words font-display text-xl font-bold">{item.company}</h3>
              {lowest&&<span className="mt-2 inline-flex rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">Prix le plus bas</span>}
            </div>
            <div className={`max-w-full rounded-xl px-3 py-2 ${selected||selectable?"bg-brand-soft text-brand":"bg-sunken text-muted"}`}>
              <p className="text-xs font-semibold">{selectable||selected?"Prix proposé":"Ancien prix proposé"}</p>
              <p className="break-words font-display text-2xl font-bold">{formatEuros(item.total_cents)} <span className="text-xs">TTC</span></p>
            </div>
          </div>
          {status&&<p className={selected?"font-bold text-brand":"text-sm text-muted"}>{status}</p>}
          {selectable&&<PassengerChooseForm reference={data.reference} invite={item.id} cents={item.total_cents}/>}
        </li>;
      })}
    </ul>}
  </section>;
}
