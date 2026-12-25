import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {isDriverPilot} from "@/lib/pilot-config";
import {PassengerInstall} from "@/components/passenger-install";
export const metadata:Metadata={title:"Installer Relais VTC",manifest:"/manifest-passager.webmanifest",robots:{index:false,follow:false}};
export default function PassengerInstallPage(){
 if(!isDriverPilot(process.env))notFound();
 return <main className="mx-auto grid w-full max-w-xl grid-cols-1 gap-4 px-4 py-8"><h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Relais VTC sur votre appareil</h1><PassengerInstall showPageLink={false}/><Link href="/passager" className="min-h-12 content-center rounded-xl border border-brand px-4 text-center font-semibold text-brand">Accéder à mon compte passager</Link></main>;
}
