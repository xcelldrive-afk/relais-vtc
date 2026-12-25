import { Back } from "@/components/ui";
import type {Metadata} from "next";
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
  <Back href="/espace/propositions">Offres reçues</Back>
  <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Mes partages</h1>
  <PilotOwnerShares data={data} query={query}/>
 </main>;
}
