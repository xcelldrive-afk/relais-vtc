import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { AuthCard } from "@/components/form";
import { getCurrentUser } from "@/lib/auth";
import { isDriverPilot,isPilotPhoneAuthEnabled } from "@/lib/pilot-config";
import { PhoneForm } from "./phone-form";
export const metadata:Metadata={title:"Connexion par téléphone",robots:{index:false,follow:false}};
export default async function PhonePage({searchParams}:{searchParams:Promise<{mode?:string}>}){
  if(!isDriverPilot(process.env))notFound();
  const requestMode=(await searchParams).mode;
  const invited=requestMode==="invitation";
  const mode=requestMode==="associer"?"attach":"login";
  const enabled=isPilotPhoneAuthEnabled(process.env);
  const u=enabled?await getCurrentUser():null;
  const allowed=enabled&&(mode==="attach"?Boolean(u?.emailVerified||u?.verifiedPhone):!u);
  return <AuthCard title={mode==="attach"?"Associer mon téléphone":invited?"Créer mon compte par téléphone":"Connexion par téléphone"} intro="Un code SMS à usage unique sécurise l’accès à votre espace client.">
    {allowed?<PhoneForm mode={mode}/>:<p role="status" className="rounded-2xl bg-accent-soft p-3 text-sm">{enabled?"Ce mode n’est pas disponible pour la session en cours.":invited?"La vérification par SMS n’est pas encore accessible dans le pilote. Demandez à votre chauffeur une invitation par e-mail.":"L’envoi de SMS est en attente d’activation dans le pilote. Utilisez la connexion par e-mail."}</p>}
    <Link href={mode==="attach"?"/passager":"/connexion?espace=passager"} className="mt-4 inline-flex min-h-11 items-center font-semibold text-brand underline">Revenir à {mode==="attach"?"mon espace":"la connexion par e-mail"}</Link>
  </AuthCard>;
}
