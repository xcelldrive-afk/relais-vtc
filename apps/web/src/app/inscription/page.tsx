import Link from "next/link";
import type { Metadata } from "next";
import {readPendingClientInvite} from "@/lib/pending-client-invite";
import { AuthCard } from "@/components/form";
import { OnboardingJourney } from "@/components/onboarding-journey";
import { hasFullApp } from "@/lib/pilot-config";
import { authSpace } from "@/lib/auth-space";
import { inviteOpen } from "@/lib/driver-invites";
import { accountsOpen, isPrivateStage, OPEN_CLIENT_NOTICE, OPEN_NOTICE, PRIVATE_NOTICE } from "@/lib/private-access";
import { SignUpForm } from "./sign-up-form";

export async function generateMetadata({ searchParams }: {searchParams: Promise<{espace?:string}>}): Promise<Metadata> { const space=authSpace((await searchParams).espace,hasFullApp(process.env)),passenger=space==="passager"; return { title: passenger?"Créer mon compte passager":space==="entreprise"?"Créer un compte entreprise":"Créer mon compte chauffeur",...(passenger?{manifest:"/manifest-passager.webmanifest",referrer:"no-referrer" as const}:{}) }; }

export default async function SignUpPage({searchParams}: {searchParams:Promise<{espace?:string;invitation?:string}>}) {
  const params = await searchParams;
  const space = authSpace(params.espace, hasFullApp(process.env)), passenger = space === "passager";
  const opened = accountsOpen(process.env), notice = isPrivateStage(process.env) && <p role="status" className="mb-4 rounded-xl bg-accent-soft p-3 text-sm">{opened ? (space === "passager" || space === "entreprise" ? OPEN_CLIENT_NOTICE : OPEN_NOTICE) : PRIVATE_NOTICE}</p>;
  // Lien d'invitation d'un chauffeur (administration → Inviter des chauffeurs).
  const token = !space && hasFullApp(process.env) && typeof params.invitation === "string" ? params.invitation : undefined, valid = token ? await inviteOpen(token) : false;
  const invited = token && <p role="status" className={`mb-4 rounded-xl p-3 text-sm ${valid ? "bg-brand-soft" : "bg-accent-soft"}`}>{valid ? <><strong>Invitation reçue.</strong> Crée ton compte, puis complète ta fiche. Elle est vérifiée avant ta première course.</> : "Ce lien d’invitation est expiré, coupé ou complet. Demande un nouveau lien."}</p>;
  if (passenger) {const pending=await readPendingClientInvite();return <AuthCard title="Créer mon compte passager" intro="Retrouvez vos réservations et rattachez votre compte à votre chauffeur de confiance.">{pending&&<p role="status" className="mb-4 rounded-xl bg-brand-soft p-3 text-sm"><strong>Invitation reçue.</strong> Créez votre compte avec le contact renseigné chez votre chauffeur. Après vérification, confirmez votre rattachement.</p>}{notice}<SignUpForm space="passager" /><Link href="/connexion/email?espace=passager" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 font-semibold text-brand">Accéder sans mot de passe</Link><Link href="/connexion/telephone" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 font-semibold text-brand">Accéder par téléphone</Link></AuthCard>;}
  if (space === "entreprise") return <AuthCard title="Compte entreprise" intro="Créez votre accès personnel. Vous présenterez ensuite votre société.">{notice}<SignUpForm space="entreprise" /></AuthCard>;
  if (hasFullApp(process.env)) return <OnboardingJourney>{invited || notice}<SignUpForm invitation={valid ? token : undefined} /><Link href="/connexion/email" className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 font-semibold text-brand">Accéder sans mot de passe</Link></OnboardingJourney>;
  return (
    <AuthCard title="Créer mon compte chauffeur" intro="Ton espace à ton nom, le partage de courses avec tes collègues. Un code de confirmation t'est envoyé par e-mail.">
      <SignUpForm />
    </AuthCard>
  );
}
