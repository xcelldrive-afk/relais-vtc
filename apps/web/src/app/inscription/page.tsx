import Link from "next/link";
import type { Metadata } from "next";
import { AuthCard } from "@/components/form";
import { OnboardingJourney } from "@/components/onboarding-journey";
import { isDriverPilot } from "@/lib/pilot-config";
import { SignUpForm } from "./sign-up-form";

export async function generateMetadata({ searchParams }: {searchParams: Promise<{espace?:string}>}): Promise<Metadata> { return { title: isDriverPilot(process.env) && (await searchParams).espace === "passager" ? "Créer mon compte passager" : "Créer mon compte chauffeur" }; }

export default async function SignUpPage({searchParams}: {searchParams:Promise<{espace?:string}>}) {
  const passenger = isDriverPilot(process.env) && (await searchParams).espace === "passager";
  if (passenger) return <AuthCard title="Créer mon compte passager" intro="Retrouvez vos réservations et rattachez votre compte à votre chauffeur de confiance."><SignUpForm passenger /><Link href="/connexion/telephone" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 font-semibold text-brand">Accéder par téléphone</Link></AuthCard>;
  if (isDriverPilot(process.env)) return <OnboardingJourney><SignUpForm /></OnboardingJourney>;
  return (
    <AuthCard title="Créer mon compte chauffeur" intro="Ton espace à ton nom, le partage de courses avec tes collègues. Un code de confirmation t'est envoyé par e-mail.">
      <SignUpForm />
    </AuthCard>
  );
}
