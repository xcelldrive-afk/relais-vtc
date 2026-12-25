import { Back } from "@/components/ui";
import type {Metadata} from "next";
import {connection} from "next/server";
import {notFound,redirect} from "next/navigation";
import Link from "next/link";
import {getCurrentUser} from "@/lib/auth";
import {passengerIdentity} from "@/lib/passenger-identity";
import {bookingContactPrefill} from "@/lib/booking-contact";
import {isDriverPilot} from "@/lib/pilot-config";
import {repeatPassengerRoute} from "@/lib/passenger-bookings";
import {passengerClientLink} from "@/lib/client-links";
import {getPublicDriver} from "@/lib/public-booking";
import {RequestForm} from "@/app/[slug]/request-form";

export const metadata:Metadata={title:"Reprendre un trajet",robots:{index:false,follow:false},referrer:"no-referrer"};
type Search={reference?:string|string[];page?:string|string[];sens?:string|string[]};
const back="/passager/courses?vue=past";

function Unavailable({description,title="Trajet indisponible",to=back}:{description:string;title?:string;to?:string}){
  return <main className="mx-auto grid w-full max-w-xl gap-4 px-5 py-8">
    <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">{title}</h1>
    <p role="status" className="rounded-2xl bg-accent-soft p-4 text-sm">{description}</p>
    <Link href={to} className="min-h-12 content-center rounded-xl bg-brand px-4 text-center font-bold text-brand-ink">{to===back?"Revenir à mon historique":"Revenir à mon espace"}</Link>
  </main>;
}

export default async function RepeatRidePage({searchParams}:{searchParams:Promise<Search>}){
  await connection();
  if(!isDriverPilot(process.env))notFound();
  const sessionUser=await getCurrentUser();
  const identity=passengerIdentity(sessionUser);
  if(!identity)redirect("/passager");
  const params=await searchParams;
  const route=await repeatPassengerRoute(identity.id,params).catch(()=>null);
  if(!route)return <Unavailable description="Ce dossier n’est plus disponible pour une reprise. Retrouvez votre trajet dans l’historique."/>;
  const link=await passengerClientLink(identity.id).catch(()=>null);
  if(!link)return <Unavailable title="Réservation indisponible" description="Rattachez d’abord votre compte à un chauffeur référent pour réserver depuis votre historique." to="/passager"/>;
  const driver=await getPublicDriver(link.slug).catch(()=>null);
  if(!driver||driver.slug!==link.slug)return <Unavailable title="Réservation indisponible" description="La réservation en ligne de votre chauffeur référent n’est pas disponible actuellement." to="/passager"/>;
  return <main className="mx-auto grid w-full max-w-xl gap-5 px-4 py-8">
    <Back href={back}>Mon historique</Back>
    <header className="grid min-w-0 gap-2">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">{params.sens==="retour"?"Réserver le retour":"Réserver à nouveau"}</h1>
      <p className="max-w-prose text-muted">Votre chauffeur référent actuel : <strong>{driver.company}</strong>.</p>
    </header>
    <p className="rounded-2xl bg-brand-soft p-4 text-sm text-brand">Les adresses de votre ancien trajet sont reprises. Confirmez chaque adresse, choisissez une nouvelle date et vos options. Le prix recalculé sera affiché avant l’envoi : aucune course n’est encore créée.</p>
    <RequestForm slug={driver.slug} seats={driver.seats} options={driver.options} vehicle={driver.vehicleLabel} pilot accountBooking initialRoute={route} initialContact={bookingContactPrefill(identity,sessionUser?.name)}/>
  </main>;
}
