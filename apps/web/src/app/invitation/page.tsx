import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {isDriverPilot} from "@/lib/pilot-config";
import {InviteLanding} from "./invite-landing";
export const metadata:Metadata={title:"Votre invitation Relais VTC",robots:{index:false,follow:false},referrer:"no-referrer",manifest:"/manifest-passager.webmanifest"};
export default function InvitationPage(){
 if(!isDriverPilot(process.env))notFound();
 return <main className="mx-auto grid w-full max-w-xl grid-cols-1 gap-4 px-4 py-8">
  <header className="grid min-w-0 gap-2"><h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Bienvenue chez Relais VTC</h1><p className="max-w-prose text-muted">Votre chauffeur vous invite à créer votre compte passager. Vérifiez votre identité, puis confirmez votre rattachement.</p></header>
  <InviteLanding/>
 </main>;
}
