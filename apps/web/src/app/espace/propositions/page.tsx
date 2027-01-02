import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { checkOfferAgenda, offerFeed, offerFeedQuery, type OfferFeedQuery } from "@/lib/dispatch/offer-agenda";
import { listActiveVehicles, vehicleWarning } from "@/lib/dispatch/vehicle-fit";
import { hasFullApp } from "@/lib/pilot-config";
import { withUser } from "@/lib/db";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { SHARE_MESSAGES } from "@/lib/share-messages";
import { listMyOffers } from "@/lib/sharing/shares";
import { group, PageHead, Row, Tabs } from "@/components/ui";
import { listOrdersToTake } from "@/lib/orders/driver";
import { OfferCard } from "./offer-card";
import { OrderCard } from "./xcell/order-card";

export const metadata: Metadata = { title: "Courses proposées" };
const views = [["all","Toutes"],["targeted","Pour toi"],["clear","Sans conflit détecté"]] as const;
const sorts = [["priority","Priorité conseillée"],["net","Revenu le plus élevé"],["pickup","Départ le plus proche"],["expiry","Expire en premier"]] as const;
const href = (view:OfferFeedQuery["view"],sort:OfferFeedQuery["sort"]) => `/espace/propositions?vue=${view}&tri=${sort}`;

async function Offers({query}:{query:OfferFeedQuery}) {
  await connection();
  const driverId=await driverIdOrRedirect();
  const [rows]=await withUser(driverId,(sql)=>[sql`SELECT status FROM app.drivers WHERE id = ${driverId}`]);
  if ((rows as {status:string}[])[0]?.status!=="verified") return <p className="rounded-2xl bg-accent-soft p-4">{SHARE_MESSAGES.not_verified}</p>;
  const [offers,vehicles,orders]=await Promise.all([listMyOffers(driverId),listActiveVehicles(driverId),listOrdersToTake(driverId)]);
  const agenda=hasFullApp(process.env)?await checkOfferAgenda(driverId,offers):new Map();
  const now=new Date();
  const {counts,items}=offerFeed(offers,agenda,now,query);
  return <>
    {orders.length>0&&<section aria-labelledby="xcell" className="grid gap-3"><h2 id="xcell" className="text-xl">Clients déjà confirmés</h2>{orders.map(o=><OrderCard key={o.id} order={o}/>)}</section>}
    {orders.length>0&&<h2 className="mt-4 text-xl">Partagées par tes collègues</h2>}
    <Tabs label="Filtrer les offres" items={views.map(([key,name])=>({href:href(key,query.sort),name,count:counts[key],active:key===query.view}))}/>
    <form method="get" className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="vue" value={query.view}/>
      <label className="grid min-w-0 flex-1 gap-1 text-xs font-bold text-muted">Trier les offres<select name="tri" defaultValue={query.sort} className="min-h-11 w-full rounded-xl border border-line bg-raised px-3 text-sm text-ink">{sorts.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <button type="submit" className="min-h-11 rounded-xl border border-line bg-raised px-4 font-semibold text-brand">Appliquer</button>
    </form>
    {items.length===0?<div className="rounded-2xl border border-hairline bg-raised p-5"><p className="font-semibold">{counts.all?"Aucune offre pour ce filtre.":"Aucune course proposée pour l’instant."}</p>{counts.all>0&&<Link href={href("all",query.sort)} className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand underline">Voir toutes les offres</Link>}</div>:<ul className="grid gap-4">{items.map(item=><OfferCard key={item.offer.shareId} item={item} now={now} vehicleNote={vehicleWarning(item.offer,vehicles)}/>)}</ul>}
    <p className="text-xs text-muted">Le montant affiché déduit les frais de plateforme et la commission de partage éventuelle. Il ne représente pas un bénéfice net ou un versement effectué. Les offres peuvent expirer ou être prises par un collègue.</p>
  </>;
}

export default async function OffersPage({searchParams}:{searchParams:Promise<{vue?:string|string[];tri?:string|string[]}>}) {
  const query=offerFeedQuery(await searchParams);
  return <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-8 sm:px-5">
    <PageHead title="Courses proposées" lead="Le client reste rattaché au chauffeur qui partage la course."/>
    <Suspense fallback={<RelaisLoader label="Chargement des offres…" className="rounded-2xl border border-line bg-raised p-5" />}><Offers query={query}/></Suspense>
    {hasFullApp(process.env)&&<nav aria-label="Autres vues du réseau" className={group}><Row href="/espace/propositions/partages">Suivre mes courses confiées</Row><Row href="/espace/propositions/comparaison">Demandes de prix réseau</Row></nav>}
  </main>;
}
