import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/form";
import { CodeForm } from "./code-form";

export const metadata: Metadata = { title: "Confirme ton e-mail" };

export default async function CodePage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const email = (await searchParams).email?.trim().toLowerCase() ?? "";
  if (!email.includes("@")) redirect("/inscription");
  return (
    <AuthCard title="Confirme ton e-mail" intro={<>Saisis le code reçu à <strong className="text-ink">{email}</strong>. Pense à regarder dans tes spams.</>}>
      <CodeForm email={email} />
    </AuthCard>
  );
}
