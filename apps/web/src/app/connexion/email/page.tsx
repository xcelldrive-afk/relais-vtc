import type {Metadata} from "next";
import {notFound} from "next/navigation";
import Link from "next/link";
import {AuthCard} from "@/components/form";
import {hasFullApp,isPilotMagicLinkEnabled} from "@/lib/pilot-config";
import {authSpace,isClientSpace,spaceQuery} from "@/lib/auth-space";
import {EmailLoginForm} from "./email-form";
export const metadata:Metadata={title:"Connexion sans mot de passe",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function EmailLoginPage({searchParams}:{searchParams:Promise<{espace?:string;erreur?:string}>}){
 if(!hasFullApp(process.env))notFound();
 const {espace,erreur}=await searchParams;const space=authSpace(espace,true),client=isClientSpace(space);
 return <AuthCard title="Connexion sans mot de passe" intro={client?`Retrouvez votre espace ${space} avec votre adresse e-mail.`:"Retrouve ton espace chauffeur avec ton adresse e-mail."}>
  {erreur==="lien"&&<p role="alert" className="mb-4 rounded-xl bg-accent-soft p-3 text-sm">Ce lien est incorrect ou expiré. Demandez un autre lien ou un code.</p>}
  <EmailLoginForm space={space} magicEnabled={isPilotMagicLinkEnabled(process.env)}/>
  <Link href={`/connexion${spaceQuery(space)}`} className="mt-4 flex min-h-11 items-center justify-center font-semibold text-brand underline">Revenir à la connexion avec mot de passe</Link>
 </AuthCard>;
}
