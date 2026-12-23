import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {readPendingClientInvite} from "@/lib/pending-client-invite";
import { AuthCard } from "@/components/form";
import { isDriverPilot } from "@/lib/pilot-config";
import { CodeForm } from "./code-form";

export const metadata: Metadata = { title: "Confirme ton e-mail" };

export default async function CodePage({ searchParams }: { searchParams: Promise<{ email?: string; envoi?: string; espace?:string }> }) {
  const params = await searchParams;
  const email = params.email?.trim().toLowerCase() ?? "";
  const passenger=isDriverPilot(process.env)&&params.espace==="passager";
  const pending=passenger?await readPendingClientInvite():null;
  if (!email.includes("@")) redirect("/inscription");
  return (
    <AuthCard title="Confirme ton e-mail" intro={<>Saisis le code reçu à <strong className="text-ink">{email}</strong>. Pense à regarder dans tes spams.</>}>
      {params.envoi === "relance" ? (
        <p role="status" className="text-sm text-muted">
          Ton compte est créé, mais l’envoi du code n’a pas pu être confirmé. Utilise « Renvoyer le code ».
        </p>
      ) : null}
      {params.envoi === "reprendre" && (
        <p role="status" className="text-sm text-muted">
          Ton compte existe, mais ton adresse reste à confirmer. Si tu n’as plus le code, utilise « Renvoyer le code ».
        </p>
      )}
      {pending&&<p role="status" className="rounded-xl bg-brand-soft p-3 text-sm">Votre invitation est conservée pendant la vérification.</p>}
      <CodeForm email={email} passenger={passenger} />
    </AuthCard>
  );
}
