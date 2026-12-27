import Link from "next/link";
import type { Metadata } from "next";
import {readPendingClientInvite} from "@/lib/pending-client-invite";
import { AuthCard } from "@/components/form";
import { btn } from "@/components/ui";
import { hasFullApp } from "@/lib/pilot-config";
import { authSpace, spaceQuery } from "@/lib/auth-space";
import { SignInForm } from "./sign-in-form";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ espace?: string }> }): Promise<Metadata> {
  const space = authSpace((await searchParams).espace, hasFullApp(process.env));
  return { title: space === "passager" ? "Connexion passager" : space === "entreprise" ? "Connexion entreprise" : space === "admin" ? "Connexion administrateur" : "Connexion chauffeur", ...(space === "passager" ? { manifest: "/manifest-passager.webmanifest" } : {}) };
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ verification?: string; espace?: string }> }) {
  const params = await searchParams;
  const pilot = hasFullApp(process.env);
  const verified = pilot && params.verification === "ok";
  const space = authSpace(params.espace, pilot), passenger = space === "passager", admin = space === "admin", business = space === "entreprise";
  const pending=passenger?await readPendingClientInvite():null;
  return (
    <AuthCard title={passenger ? "Connexion passager" : business ? "Connexion entreprise" : admin ? "Connexion administrateur" : "Connexion chauffeur"} intro={passenger ? "Retrouvez votre chauffeur, vos demandes et vos réservations." : business ? "Retrouvez les déplacements et les relevés de votre société." : admin ? "Réservé aux comptes administrateurs de Relais VTC." : "Retrouve tes courses, tes clients et ton réseau."}>
      {verified && (
        <p role="status" className="mb-4 rounded-xl bg-brand-soft px-3 py-2 text-sm text-ink">
          {passenger || business ? "E-mail confirmé. Connectez-vous avec votre adresse et votre mot de passe." : "E-mail confirmé. Connecte-toi avec ton adresse et ton mot de passe pour terminer la création de ton espace."}
        </p>
      )}
      {pending&&<p role="status" className="mb-4 rounded-xl bg-brand-soft p-3 text-sm">Votre invitation est conservée. Connectez-vous avec le contact renseigné chez votre chauffeur.</p>}
      <SignInForm space={space} />
      {pilot && !admin && <>
        <p className="my-5 flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">ou sans mot de passe</p>
        <div className={`grid gap-2 ${business ? "" : "grid-cols-2"}`}>
          <Link href={`/connexion/email${spaceQuery(space)}`} className={btn.secondary + " px-3"}>Code par e-mail</Link>
          {!business && <Link href="/connexion/telephone" className={btn.secondary + " px-3"}>Par téléphone</Link>}
        </div>
        {space
          ? <nav aria-label="Autres accès" className="mt-6 flex flex-wrap gap-x-5">
              {passenger ? <Link href="/connexion?espace=entreprise" className={btn.quiet}>Accès entreprise</Link> : <Link href="/connexion?espace=passager" className={btn.quiet}>Accès passager</Link>}
              <Link href="/connexion" className={btn.quiet}>Vous êtes chauffeur ?</Link>
            </nav>
          : <nav aria-label="Côté client" className="mt-6"><Link href="/connexion?espace=passager" className={btn.quiet}>Vous êtes client ? Connexion passager</Link></nav>}
      </>}
    </AuthCard>
  );
}
