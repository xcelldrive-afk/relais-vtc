import Link from "next/link";
import type { Metadata } from "next";
import { hubBySlug, hubPlace } from "@relais/shared";
import { BookingStart } from "@/components/booking-start";
import { SceneHero } from "@/components/scene-hero";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Facts, FaqList, RelatedLinks } from "@/components/local-page";
import { Sources } from "@/components/sources";
import { btn } from "@/components/ui";
import {IconBadge,Chevron} from "@/components/icons";
import { getCity } from "@/lib/directory";
import { ordersOpenIn } from "@/lib/orders/orders";
import { hasFullApp } from "@/lib/pilot-config";
import { publicOrigin, publicPage, pageGraph, webPage, breadcrumbs, faqSchema } from "@/lib/seo";
import { isApproved } from "@/lib/local-content";
import { WEST_CONTENT, WEST_ROUTE_CARDS, westTransferPath, type WestTransferKey } from "@/lib/west-transfer-content";

export function westTransferMetadata(key: WestTransferKey):Metadata{
  const c=WEST_CONTENT[key],path=westTransferPath(key);
  return publicPage({title:c.title,description:c.description,path,exact:true,approved:isApproved(path)});
}
export function WestRouteLinks({current}:{current?:string}){
 return <section aria-labelledby="destinations-grand-ouest" className="grid gap-4">
  <div><h2 id="destinations-grand-ouest" className="text-2xl">Au départ de Nantes Atlantique, vers le Grand Ouest</h2><p className="mt-2 text-muted">Choisissez une destination et préparez les détails de votre trajet.</p></div>
  <div className="grid gap-3 sm:grid-cols-2">{WEST_ROUTE_CARDS.filter(c=>c.path!==current).map(c=><Link className="relais-visual-link epure-ligne grid min-w-0 gap-3 rounded-2xl border border-line bg-raised p-5 hover:border-brand/40 hover:bg-sunken" href={c.path} key={c.path}><span className="flex items-center gap-3 font-semibold"><IconBadge name="compass" size="sm"/><span className="min-w-0 break-words">{c.title}</span></span><span className="text-sm text-muted">{c.detail}</span><span className="flex items-center gap-1 text-sm font-medium text-brand">Préparer le trajet <Chevron/></span></Link>)}</div>
 </section>;
}
export async function WestTransferLanding({route}:{route:WestTransferKey}){
 const c=WEST_CONTENT[route],path=westTransferPath(route),origin=publicOrigin(), nte=hubBySlug("aeroport-nantes-atlantique")!;
 const [city,orders]=await Promise.all([getCity("nantes"),ordersOpenIn("44")]); const open=!!city || orders;
 const crumbs=[{name:"France",path:"/"},{name:"Trajets",path:"/trajets"},{name:c.heading,path}];
 return <main className="epure">
   <script type="application/ld+json" dangerouslySetInnerHTML={{__html:pageGraph(origin,webPage(origin,{path,name:c.heading,description:c.description,checked:"2026-12-28",cites:c.sources.map(s=>s.url)}),breadcrumbs(origin,crumbs),faqSchema(c.faq))}} />
   <Breadcrumbs items={crumbs}/>
   <SceneHero compact title={c.heading} lead={c.lead} journey={{from:"airport",to:"address"}}>
   {open ? <><BookingStart from={hubPlace(nte)} city={city?"nantes":undefined} account={hasFullApp(process.env)}/><p className="text-sm text-muted">L&apos;adresse exacte de votre destination doit être renseignée ; aucun prix unique n&apos;est annoncé pour ce secteur.</p></> : <div className="grid justify-items-center gap-3"><p className="text-muted">Les réservations en ligne ne sont pas annoncées disponibles ici actuellement.</p><Link className={btn.primary} href="/chauffeurs/nantes">Voir la situation à Nantes</Link></div>}
   </SceneHero>
   <div className="mx-auto grid max-w-4xl gap-12 px-5 pb-16 sm:gap-16">
      <section className="grid gap-4" aria-labelledby="points-arrivee"><h2 id="points-arrivee" className="text-2xl">Préciser votre destination</h2><ul className="grid gap-3 sm:grid-cols-2">{c.choices.map(x=><li key={x.label} className="rounded-2xl border border-line bg-raised p-5"><h3 className="font-semibold">{x.label}</h3><p className="mt-2 text-sm text-muted">{x.note}</p></li>)}</ul>{open && <div className="flex flex-wrap gap-3"><Link className={btn.primary} href="/reserver?depuis=aeroport-nantes-atlantique">Préparer mon aller</Link><Link className={btn.secondary} href="/reserver?vers=aeroport-nantes-atlantique">Préparer mon retour</Link></div>}</section>
      <Facts title="Bien organiser le transfert" facts={c.facts}/>
      <FaqList faq={c.faq}/>
      <WestRouteLinks current={path}/>
      <RelatedLinks links={[{href:"/trajets/transfert-aeroport-hotel/nantes",label:"Arriver à Nantes Atlantique et rejoindre votre hôtel"},{href:"/chauffeurs/nantes",label:"Chauffeurs VTC à Nantes"},{href:"/chauffeurs/departement/loire-atlantique",label:"Transports en Loire-Atlantique"},{href:"/chauffeurs/region/pays-de-la-loire",label:"Préparer vos trajets en Pays de la Loire"}]}/>
      <Sources sources={c.sources} checked="2026-12-28"/>
   </div>
 </main>;
}
