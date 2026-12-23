import type { Metadata } from "next";
import { AuthCard } from "@/components/form";
import { OnboardingJourney } from "@/components/onboarding-journey";
import { isDriverPilot } from "@/lib/pilot-config";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Créer mon compte chauffeur" };

export default function SignUpPage() {
  if (isDriverPilot(process.env)) return <OnboardingJourney><SignUpForm /></OnboardingJourney>;
  return (
    <AuthCard title="Créer mon compte chauffeur" intro="Ton espace à ton nom, le partage de courses avec tes collègues. Un code de confirmation t'est envoyé par e-mail.">
      <SignUpForm />
    </AuthCard>
  );
}
