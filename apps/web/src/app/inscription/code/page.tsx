import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/form";
import { isDriverPilot } from "@/lib/pilot-config";
import { CodeForm } from "./code-form";

export const metadata: Metadata = { title: "Confirme ton e-mail" };

export default async function CodePage({ searchParams }: { searchParams: Promise<{ email?: string; envoi?: string; espace?:string }> }) {
  const params = await searchParams;
  const email = params.email?.trim().toLowerCase() ?? "";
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
      <CodeForm email={email} passenger={isDriverPilot(process.env) && params.espace === "passager"} />
    </AuthCard>
  );
}
