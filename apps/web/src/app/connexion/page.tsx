import Link from "next/link";
import type { Metadata } from "next";
import {readPendingClientInvite} from "@/lib/pending-client-invite";
import { AuthCard } from "@/components/form";
import { btn } from "@/components/ui";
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
      {pilot && <>
        <p className="my-5 flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">ou sans mot de passe</p>
        <div className="grid grid-cols-2 gap-2">
          <Link href={passenger ? "/connexion/email?espace=passager" : "/connexion/email"} className={btn.secondary + " px-3"}>Code par e-mail</Link>
          <Link href="/connexion/telephone" className={btn.secondary + " px-3"}>Par téléphone</Link>
        </div>
        <Link href={passenger ? "/connexion" : "/connexion?espace=passager"} className={btn.quiet + " mt-6"}>{passenger ? "Vous êtes chauffeur ? Accès chauffeur" : "Tu cherches un trajet ? Accès passager"}</Link>
      </>}
    </AuthCard>
  );
}
