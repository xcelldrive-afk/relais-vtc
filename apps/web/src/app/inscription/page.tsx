import Link from "next/link";
import type { Metadata } from "next";
import {readPendingClientInvite} from "@/lib/pending-client-invite";
import { AuthCard } from "@/components/form";
import { OnboardingJourney } from "@/components/onboarding-journey";
import { isDriverPilot } from "@/lib/pilot-config";
import { SignUpForm } from "./sign-up-form";

export async function generateMetadata({ searchParams }: {searchParams: Promise<{espace?:string}>}): Promise<Metadata> { const passenger=isDriverPilot(process.env)&&(await searchParams).espace==="passager"; return { title: passenger?"Créer mon compte passager":"Créer mon compte chauffeur",...(passenger?{manifest:"/manifest-passager.webmanifest",referrer:"no-referrer" as const}:{}) }; }

export default async function SignUpPage({searchParams}: {searchParams:Promise<{espace?:string}>}) {
  const passenger = isDriverPilot(process.env) && (await searchParams).espace === "passager";
  if (passenger) {const pending=await readPendingClientInvite();return <AuthCard title="Créer mon compte passager" intro="Retrouvez vos réservations et rattachez votre compte à votre chauffeur de confiance.">{pending&&<p role="status" className="mb-4 rounded-xl bg-brand-soft p-3 text-sm"><strong>Invitation reçue.</strong> Créez votre compte avec le contact renseigné chez votre chauffeur. Après vérification, confirmez votre rattachement.</p>}<SignUpForm passenger /><Link href="/connexion/email?espace=passager" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 font-semibold text-brand">Accéder sans mot de passe</Link><Link href="/connexion/telephone" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 font-semibold text-brand">Accéder par téléphone</Link></AuthCard>;}
  if (isDriverPilot(process.env)) return <OnboardingJourney><SignUpForm /><Link href="/connexion/email" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 font-semibold text-brand">Accéder sans mot de passe</Link></OnboardingJourney>;
  return (
    <AuthCard title="Créer mon compte chauffeur" intro="Ton espace à ton nom, le partage de courses avec tes collègues. Un code de confirmation t'est envoyé par e-mail.">
      <SignUpForm />
    </AuthCard>
  );
}
