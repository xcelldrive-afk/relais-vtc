import Link from "next/link";
import type { Metadata } from "next";
import { AuthCard } from "@/components/form";
import { isDriverPilot } from "@/lib/pilot-config";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Connexion" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ verification?: string }> }) {
  const verified = isDriverPilot(process.env) && (await searchParams).verification === "ok";
  return (
    <AuthCard title="Connexion" intro="Retrouve tes courses, tes clients et ton réseau.">
      {verified && (
        <p role="status" className="mb-4 rounded-xl bg-brand-soft px-3 py-2 text-sm text-ink">
          E-mail confirmé. Connecte-toi avec ton adresse et ton mot de passe pour terminer la création de ton espace.
        </p>
      )}
      <SignInForm />
      {isDriverPilot(process.env) && <Link href="/connexion/telephone" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 font-semibold text-brand">Me connecter avec mon téléphone</Link>}
    </AuthCard>
  );
}
