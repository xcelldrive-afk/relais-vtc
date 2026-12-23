import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {isFleetId,readFleetVehicles,type FleetVehicles} from "@/lib/drivers/fleet-vehicles";
import {vehicleCategories} from "@/lib/drivers/vehicle-inventory";
import {ShareVehicleForm} from "./share-form";
export const metadata:Metadata={title:"Véhicules partagés · Relais VTC",robots:{index:false,follow:false}};
const panel="grid min-w-0 gap-4 rounded-3xl border border-line bg-raised p-5 sm:p-6";
function Characteristics({v}:{v:FleetVehicles["shared"][number]|FleetVehicles["own"][number]}){
 return <><p className="text-xs font-bold uppercase tracking-widest text-brand">{vehicleCategories[v.category]}</p><h3 className="break-words font-display text-2xl font-bold">{v.make} {v.model}</h3><div className="flex flex-wrap gap-2 text-sm"><span className="rounded-xl bg-sunken px-3 py-2">{v.seats} places passager</span><span className="rounded-xl bg-sunken px-3 py-2">{v.luggage===null?"Bagages à renseigner":`${v.luggage} valises standard`}</span></div></>;
}
export default async function FleetVehiclesPage({params}:{params:Promise<{id:string}>}){
 await connection();if(!isDriverPilot(process.env))notFound();
 const driver=await driverIdOrRedirect(),{id}=await params;if(!isFleetId(id))notFound();
 const result=await readFleetVehicles(driver,id).then(data=>({data,error:false as const})).catch(()=>({data:null,error:true as const}));
 if(!result.error&&result.data===null)notFound();const data=result.data;
 return <main className="mx-auto grid w-full max-w-4xl gap-5 px-5 py-8">
  <Link href="/espace/profil/flotte" className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">← Mon équipe</Link>
  <header className="relais-reveal grid gap-3 rounded-3xl bg-ink px-5 py-6 text-surface sm:p-8"><p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Mon équipe · Parc partagé</p><h1 className="break-words font-display text-3xl font-bold sm:text-4xl">{data?.name??"Véhicules partagés"}</h1><p className="text-sm leading-relaxed opacity-90">Des caractéristiques utiles pour connaître le parc, sans partager les plaques, les justificatifs, les coûts ou les courses. Cette liste ne confirme ni la disponibilité ni l’autorisation d’utiliser un véhicule.</p>{data&&<div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-white/10 p-3"><strong className="block font-display text-2xl tabular-nums">{data.own.filter(v=>v.share_id).length}</strong><span className="text-xs font-semibold">Mes partages consentis</span></div><div className="rounded-xl bg-white/10 p-3"><strong className="block font-display text-2xl tabular-nums">{data.shared.length}</strong><span className="text-xs font-semibold">Véhicules des collègues visibles</span></div></div>}</header>
  {!data?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Impossible de charger le parc partagé. Réessaie plus tard.</p>:<>
   {!data.can_share&&<p className="rounded-2xl bg-accent-soft p-4 text-sm">Accès au parc partagé suspendu : les profils doivent être vérifiés. Tu peux toujours retirer tes consentements existants.</p>}
   <section className="grid gap-3"><div><h2 className="font-display text-xl font-bold">Mes véhicules</h2><p className="text-sm text-muted">Toi seul peux donner ou retirer la visibilité de tes véhicules. Les immatriculations ci-dessous restent dans ton espace privé.</p></div>
    {!data.own.length?<div className={panel}><p>Ton inventaire est vide.</p><Link href="/espace/profil/vehicules" className="min-h-11 content-center font-semibold text-brand underline">Ajouter un véhicule dans mon inventaire</Link></div>:data.own.map(v=><article key={v.id} className={panel}><div className="flex flex-wrap items-start justify-between gap-2"><div className="grid min-w-0 gap-2"><Characteristics v={v}/><p className="text-sm text-muted">{v.plate??"Immatriculation non renseignée"} · visible par toi</p></div><span className={`rounded-full px-3 py-2 text-xs font-bold ${v.share_id?"bg-brand-soft text-brand":"bg-sunken text-muted"}`}>{v.share_id?(data.can_share?"Visibilité consentie":"Partage suspendu"):"Privé"}</span></div>
     {v.share_id?<details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">Retirer la visibilité</summary><ShareVehicleForm fleet={data.id} target={v.share_id} kind="revoke"/></details>:data.can_share&&<details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">Partager les caractéristiques</summary><ShareVehicleForm fleet={data.id} target={v.id} kind="share" consent={{context:data.consent_context,version:v.share_version}}/></details>}
    </article>)}
   </section>
   {data.can_share&&<section className="grid gap-3"><div><h2 className="font-display text-xl font-bold">Véhicules des collègues</h2><p className="text-sm text-muted">Partagés volontairement. Contacte le propriétaire avant toute organisation de transport.</p></div>{data.shared.length?<div className="grid gap-3 sm:grid-cols-2">{data.shared.map(v=><article key={v.id} className={panel}><Characteristics v={v}/><p className="break-words text-sm text-muted">Titulaire : {v.owner}</p><p className="text-xs font-semibold text-brand">Visibilité uniquement</p></article>)}</div>:<p className="rounded-2xl border border-line bg-raised p-5 text-sm">Aucun véhicule de collègue partagé pour le moment.</p>}</section>}
  </>}
 </main>;
}
