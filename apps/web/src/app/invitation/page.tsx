import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {isDriverPilot} from "@/lib/pilot-config";
import {InviteLanding} from "./invite-landing";
export const metadata:Metadata={title:"Votre invitation Relais VTC",robots:{index:false,follow:false},referrer:"no-referrer",manifest:"/manifest-passager.webmanifest"};
export default function InvitationPage(){
 if(!isDriverPilot(process.env))notFound();
 return <main className="mx-auto grid w-full max-w-xl grid-cols-1 gap-4 px-4 py-8">
  <header className="relais-reveal rounded-[1.75rem] bg-[#123e3c] p-6 text-[#f3efe0] sm:p-8"><p className="text-xs font-bold uppercase tracking-widest text-[#c0ebd2]">Invitation personnelle</p><h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Bienvenue chez Relais VTC</h1><p className="mt-3 text-[#d0e8df]">Votre chauffeur vous invite à créer votre compte passager. Vérifiez votre identité, puis confirmez votre rattachement.</p></header>
  <InviteLanding/>
 </main>;
}
