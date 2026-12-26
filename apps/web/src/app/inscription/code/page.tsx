import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {readPendingClientInvite} from "@/lib/pending-client-invite";
import { AuthCard } from "@/components/form";
import { hasFullApp } from "@/lib/pilot-config";
import { authSpace, isClientSpace } from "@/lib/auth-space";
import { CodeForm } from "./code-form";

export const metadata: Metadata = { title: "Confirme ton e-mail" };

export default async function CodePage({ searchParams }: { searchParams: Promise<{ email?: string; envoi?: string; espace?:string }> }) {
  const params = await searchParams;
  const email = params.email?.trim().toLowerCase() ?? "";
  const space=authSpace(params.espace,hasFullApp(process.env)),passenger=space==="passager",client=isClientSpace(space);
  const pending=passenger?await readPendingClientInvite():null;
  if (!email.includes("@")) redirect("/inscription");
  return (
    <AuthCard title={client ? "Confirmez votre e-mail" : "Confirme ton e-mail"} intro={<>{client ? "Saisissez" : "Saisis"} le code reçu à <strong className="text-ink">{email}</strong>. {client ? "Regardez aussi dans vos indésirables." : "Pense à regarder dans tes spams."}</>}>
      {params.envoi === "relance" ? (
        <p role="status" className="text-sm text-muted">
          Le compte est créé, mais l’envoi du code n’a pas pu être confirmé. Le bouton « Renvoyer un code » permet de réessayer.
        </p>
      ) : null}
      {params.envoi === "reprendre" && (
        <p role="status" className="text-sm text-muted">
          Le compte existe, mais l’adresse reste à confirmer. Sans code sous la main, le bouton « Renvoyer un code » en envoie un nouveau.
        </p>
      )}
      {pending&&<p role="status" className="rounded-xl bg-brand-soft p-3 text-sm">Votre invitation est conservée pendant la vérification.</p>}
      <CodeForm email={email} space={client ? space : null} />
    </AuthCard>
  );
}
