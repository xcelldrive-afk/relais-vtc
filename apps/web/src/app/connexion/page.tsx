import Link from "next/link";
import type { Metadata } from "next";
import {readPendingClientInvite} from "@/lib/pending-client-invite";
import { AuthCard } from "@/components/form";
import { isDriverPilot } from "@/lib/pilot-config";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Connexion" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ verification?: string; espace?: string }> }) {
  const params = await searchParams;
  const pilot = isDriverPilot(process.env);
  const verified = pilot && params.verification === "ok";
  const passenger = pilot && params.espace === "passager";
  const pending=passenger?await readPendingClientInvite():null;
  return (
    <AuthCard title={passenger ? "Connexion passager" : "Connexion"} intro={passenger ? "Retrouvez votre chauffeur, vos demandes et vos réservations." : "Retrouve tes courses, tes clients et ton réseau."}>
      {verified && (
        <p role="status" className="mb-4 rounded-xl bg-brand-soft px-3 py-2 text-sm text-ink">
          E-mail confirmé. Connecte-toi avec ton adresse et ton mot de passe pour terminer la création de ton espace.
        </p>
      )}
      {pending&&<p role="status" className="mb-4 rounded-xl bg-brand-soft p-3 text-sm">Votre invitation est conservée. Connectez-vous avec le contact renseigné chez votre chauffeur.</p>}
      <SignInForm passenger={passenger} />
      {pilot && <Link href={passenger ? "/connexion/email?espace=passager" : "/connexion/email"} className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 font-semibold text-brand">Me connecter sans mot de passe</Link>}
      {pilot && <Link href="/connexion/telephone" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 font-semibold text-brand">Me connecter avec mon téléphone</Link>}
      {pilot && <Link href={passenger ? "/connexion" : "/connexion?espace=passager"} className="mt-3 flex min-h-11 items-center justify-center text-sm font-semibold text-brand underline">{passenger ? "Accès chauffeur" : "Accès passager"}</Link>}
    </AuthCard>
  );
}
