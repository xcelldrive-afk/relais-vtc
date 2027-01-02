import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hubDepartment, hubPlace, regionOfDepartment } from "@relais/shared";
import Link from "next/link";
import { BookingStart } from "@/components/booking-start";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SceneHero } from "@/components/scene-hero";
import { FaqList, RelatedLinks } from "@/components/local-page";
import { Sources } from "@/components/sources";
import { btn } from "@/components/ui";
import {IconBadge} from "@/components/icons";
import { getCity } from "@/lib/directory";
import { ordersOpenIn } from "@/lib/orders/orders";
import { hasFullApp } from "@/lib/pilot-config";
import { relatedAirportLinks,distinctInternalLinks } from "@/lib/internal-links";
import { regionalAirportBySegment } from "@/lib/regional-airport-content";
import { IATA, regionPath } from "@/lib/region-content";
import { AIRPORT_TRANSFERS, HOTEL_TRANSFERS, BOOKING_HOTEL_GUIDE } from "@/lib/airport-transfers";
import { isApproved } from "@/lib/local-content";
import { publicOrigin, publicPage, pageGraph, webPage, breadcrumbs, faqSchema } from "@/lib/seo";
import { fitTitle, fitDescription } from "@/lib/seo-paths";
import { TRIPS, tripPath } from "@/lib/trips";

export const dynamic = "force-dynamic";
type Params=Promise<{aeroport:string}>;
const load=async(params:Params)=>regionalAirportBySegment((await params).aeroport);
export async function generateMetadata({params}:{params:Params}):Promise<Metadata>{
 const r=await load(params); if(!r)return {title:"Aéroport introuvable",robots:{index:false}};
 const {profile,hub,path}=r, code=IATA[hub.slug]??"";
 return publicPage({title:fitTitle(`Transfert aéroport ${profile.short} : taxi ou VTC`,`Transfert aéroport ${profile.short}`),exact:true,path,approved:isApproved(path),
 description:fitDescription(`Transfert ${profile.short} (${code}) : ${profile.keywords}.`,["Comparez un VTC réservé et vérifiez le prix et la disponibilité."],"")});
}
export default async function RegionalAirportPage({params}:{params:Params}){
 const r=await load(params);if(!r)notFound();const {profile,hub,path}=r,dep=hubDepartment(hub),region=regionOfDepartment(dep);
 if(!dep||!region)notFound();
 const [city,orders]=await Promise.all([getCity(hub.citySlug),ordersOpenIn(dep)]);
 const open=!!city||orders,code=IATA[hub.slug]??"",origin=publicOrigin();
 const title=`Transfert aéroport ${profile.short}`,crumbs=[{name:"France",path:"/"},{name:"Aéroports",path:AIRPORT_TRANSFERS},{name:profile.short,path}];
 const faq=[
 {question:`Où aller depuis l'aéroport ${profile.short} ?`,answer:`Parmi les destinations à préparer : ${profile.destinations.map(d=>d.label).join(" ; ")}. Ce sont des repères locaux, pas des offres de transport confirmées. Renseignez l'adresse exacte.`},
 {question:`Que faut-il préciser pour un transfert ${profile.short} ?`,answer:profile.tip},
 {question:`Combien coûte un taxi ou un VTC à ${profile.short} ?`,answer:`Le tarif de taxi est réglementé localement, tandis que le VTC affiche un prix pour le trajet choisi. Saisissez les adresses et la date. ${open?"Comparez les offres et vérifiez la confirmation avant le départ.":"Relais VTC ne propose actuellement pas de réservation pour ce départ ; consultez les solutions locales."}`},
 ];
 const related=TRIPS.filter(t=>t.from===hub.slug||t.to===hub.slug);
 return <main className="epure">
   <script type="application/ld+json" dangerouslySetInnerHTML={{__html:pageGraph(origin,webPage(origin,{path,name:title,description:profile.lead,about:{"@type":"Airport",name:hub.name,iataCode:code,geo:{"@type":"GeoCoordinates",latitude:hub.lat,longitude:hub.lon}},checked:"2026-12-28",cites:[profile.source.url]}),breadcrumbs(origin,crumbs),faqSchema(faq))}}/>
   <Breadcrumbs items={crumbs}/>
   <SceneHero compact title={title} lead={profile.lead} journey={{from:"airport",to:"address"}}>
     <p className="text-sm text-muted">{code} · {region.name}</p>
     <p className="text-sm text-muted">Vérifiez les horaires et les liaisons de votre vol auprès de la compagnie : ils peuvent évoluer.</p>
     {open ? <BookingStart from={hubPlace(hub)} city={city?hub.citySlug:undefined} account={hasFullApp(process.env)}/> : <div className="grid justify-items-center gap-3"><p className="text-muted">Aucun chauffeur réservable n&apos;est annoncé pour ce départ actuellement. Les repères ci-dessous restent utiles pour organiser votre séjour.</p><Link className={btn.primary} href={regionPath(region.slug)}>Consulter les solutions régionales</Link></div>}
   </SceneHero>
   <div className="mx-auto grid max-w-4xl gap-12 px-5 pb-16 sm:gap-16">
     <section aria-labelledby="destinations-aeroport" className="grid gap-4">
       <div><h2 id="destinations-aeroport" className="text-2xl">Destinations depuis {profile.short}</h2><p className="mt-2 text-muted">Pour un hôtel, une gare ou un site de visite, confirmez l&apos;adresse et les horaires.</p></div>
       <ul className="grid gap-3 sm:grid-cols-2">{profile.destinations.map(d=><li key={d.label} className="rounded-2xl border border-line bg-raised p-5"><h3 className="flex items-center gap-3 font-semibold"><IconBadge name="pin" size="sm"/><span className="min-w-0 break-words">{d.label}</span></h3><p className="mt-2 leading-relaxed text-muted">{d.note}</p></li>)}</ul>
       {open && <div className="flex flex-wrap gap-3"><Link className={btn.primary} href={`/reserver?depuis=${hub.slug}`}>Préparer l&apos;aller</Link><Link className={btn.secondary} href={`/reserver?vers=${hub.slug}`}>Préparer le retour</Link></div>}
     </section>
     <section className="rounded-2xl border border-line bg-raised p-5 sm:p-7"><h2 className="text-xl">Conseil local pour votre transfert</h2><p className="mt-3 leading-relaxed text-muted">{profile.tip}</p><p className="mt-3 text-sm text-muted">Pour partir sans réservation, consultez la station de taxis de l&apos;aéroport. Relais VTC réserve uniquement des VTC, selon disponibilité.</p></section>
     <FaqList faq={faq}/>
     <RelatedLinks links={distinctInternalLinks([...related.map(t=>({href:tripPath(t.slug),label:t.title})),...relatedAirportLinks(hub,!!city),{href:HOTEL_TRANSFERS,label:"Transfert aéroport–hôtel"},{href:BOOKING_HOTEL_GUIDE,label:"Hôtel réservé sur Booking.com ?"},{href:AIRPORT_TRANSFERS,label:"Tous les aéroports"}],path)}/>
     <Sources sources={[profile.source]} checked="2026-12-28"/>
   </div>
 </main>;
}
