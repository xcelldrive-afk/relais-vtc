import { Back } from "@/components/ui";
import type {Metadata} from "next";
import {connection} from "next/server";
import {notFound,redirect} from "next/navigation";
import {randomUUID} from "node:crypto";
import {formatParis} from "@relais/shared";
import {getCurrentUser} from "@/lib/auth";
import {passengerIdentity} from "@/lib/passenger-identity";
import {hasFullApp} from "@/lib/pilot-config";
import {changeReference} from "@/lib/passenger-change-input";
import {passengerChangeContext} from "@/lib/passenger-change-requests";
import {ChangeForm} from "./change-form";
export const metadata:Metadata={title:"Gérer ma réservation",robots:{index:false,follow:false},referrer:"no-referrer"};

export default async function ManageBookingPage({searchParams}:{searchParams:Promise<{reference?:string|string[]}>}){
 await connection();if(!hasFullApp(process.env))notFound();
 const identity=passengerIdentity(await getCurrentUser());if(!identity)redirect("/passager");
 const {reference}=await searchParams;if(typeof reference!=="string"||!changeReference.test(reference))notFound();
 const data=await passengerChangeContext(identity.id,reference).catch(()=>undefined);
 if(data===null)notFound();
 return <main className="mx-auto grid w-full max-w-xl gap-4 px-4 py-8">
  <Back href="/passager/courses">Mes réservations</Back>
  <header className="grid min-w-0 gap-2"><h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Modifier ou annuler</h1><p className="max-w-prose text-muted">Votre chauffeur examine la demande avant tout changement.</p></header>
  {!data?<section className="grid gap-3"><p role="alert" className="rounded-2xl bg-accent-soft p-4">La gestion est momentanément indisponible. Aucune nouvelle demande ne peut être envoyée ici tant que le dossier n’est pas vérifié.</p><form method="get" action="/passager/courses/gestion" className="grid"><input type="hidden" name="reference" value={reference}/><button type="submit" className="min-h-12 rounded-xl border border-line bg-raised px-4 font-semibold text-ink hover:border-brand">Réessayer la lecture du dossier</button></form></section>:<>
   <section className="grid min-w-0 gap-2 rounded-3xl border border-line bg-raised p-5">
    <h2 className="font-display text-xl font-bold">{data.reference}</h2><p>{formatParis(new Date(data.pickup_at))} · {data.company}</p>
    <p className="break-words text-sm"><strong>Départ</strong> · {data.pickup}</p><p className="break-words text-sm"><strong>Arrivée</strong> · {data.dropoff}</p>
   </section>
   {data.request&&<section aria-label="Dernière demande" className="grid min-w-0 gap-2 rounded-3xl border border-line bg-raised p-5">
    <p className="text-xs font-bold text-brand">{data.request.read_at?"Lue par votre chauffeur":"En attente de lecture"}</p><h2 className="font-display text-xl font-bold">Demande {data.request.kind==="cancel"?"d’annulation":"de modification"}</h2>
    <p className="whitespace-pre-wrap break-words text-sm">{data.request.note}</p><p className="text-xs text-muted">Enregistrée le {formatParis(new Date(data.request.created_at))}. La lecture ne constitue pas un accord.</p>
   </section>}
   {data.can_request&&(!data.request||data.request.read_at)?<ChangeForm reference={data.reference} request={randomUUID()}/>:<p role="status" className="rounded-2xl bg-brand-soft p-4 text-sm">{data.can_request?"Une demande attend déjà la lecture de votre chauffeur.":"Le dossier ne permet plus de nouvelle demande en ligne. Retrouvez votre suivi pour contacter le chauffeur si nécessaire."}</p>}
   <p className="text-xs text-muted">Le trajet, le prix et les règlements restent inchangés. Pour une annulation urgente, contactez directement votre chauffeur lorsque ses coordonnées sont disponibles dans le suivi. Aucune condition tarifaire nouvelle n’est appliquée ici.</p>
  </>}
 </main>;
}
