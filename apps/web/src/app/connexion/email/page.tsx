import type {Metadata} from "next";
import {notFound} from "next/navigation";
import Link from "next/link";
import {AuthCard} from "@/components/form";
import {isDriverPilot,isPilotMagicLinkEnabled} from "@/lib/pilot-config";
import {EmailLoginForm} from "./email-form";
export const metadata:Metadata={title:"Connexion sans mot de passe",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function EmailLoginPage({searchParams}:{searchParams:Promise<{espace?:string;erreur?:string}>}){
 if(!isDriverPilot(process.env))notFound();
 const {espace,erreur}=await searchParams;const passenger=espace==="passager";
 return <AuthCard title="Connexion sans mot de passe" intro={passenger?"Retrouvez votre espace passager avec votre adresse e-mail.":"Retrouve ton espace chauffeur avec ton adresse e-mail."}>
  {erreur==="lien"&&<p role="alert" className="mb-4 rounded-xl bg-accent-soft p-3 text-sm">Ce lien est incorrect ou expiré. Demandez un autre lien ou un code.</p>}
  <EmailLoginForm passenger={passenger} magicEnabled={isPilotMagicLinkEnabled(process.env)}/>
  <Link href={passenger?"/connexion?espace=passager":"/connexion"} className="mt-4 flex min-h-11 items-center justify-center font-semibold text-brand underline">Revenir à la connexion avec mot de passe</Link>
 </AuthCard>;
}
