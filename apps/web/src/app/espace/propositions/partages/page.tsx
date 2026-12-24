import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {connection} from "next/server";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {getPilotOwnerShares,parseOwnerShares} from "@/lib/sharing/pilot-owner-followup";
import {PilotOwnerShares} from "@/components/pilot-owner-shares";
export const metadata:Metadata={title:"Suivi de mes partages",robots:{index:false,follow:false}};
export default async function SharesPage({searchParams}:{searchParams:Promise<{etat?:string;q?:string;page?:string}>}){
 await connection();
 if(!isDriverPilot(process.env))notFound();
 const id=await driverIdOrRedirect(),query=parseOwnerShares(await searchParams);
 const data=await getPilotOwnerShares(id,query).catch(()=>null);
 return <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
  <Link href="/espace/propositions" className="inline-flex min-h-11 w-fit items-center font-semibold text-brand">← Offres reçues</Link>
  <h1 className="font-display text-3xl font-bold">Mes partages</h1>
  <PilotOwnerShares data={data} query={query}/>
 </main>;
}
