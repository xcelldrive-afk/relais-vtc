import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {connection} from "next/server";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {getPilotQuoteFollowup,parseQuoteFollowup} from "@/lib/quotes/pilot-followup";
import {PilotQuoteFollowup} from "@/components/pilot-quote-followup";
export const metadata:Metadata={title:"Suivi de mes devis",robots:{index:false,follow:false}};
export default async function QuotesPage({searchParams}:{searchParams:Promise<{etat?:string;q?:string;page?:string}>}){
 await connection();
 if(!isDriverPilot(process.env))notFound();
 const id=await driverIdOrRedirect(),query=parseQuoteFollowup(await searchParams);
 const data=await getPilotQuoteFollowup(id,query).catch(()=>null);
 return <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
  <Link href="/espace/courses?vue=a-traiter&filtre=devis" className="inline-flex min-h-11 w-fit items-center font-semibold text-brand">← Mes courses</Link>
  <h1 className="font-display text-3xl font-bold">Mes devis</h1>
  <PilotQuoteFollowup data={data} query={query}/>
 </main>;
}
