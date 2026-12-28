import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Back, PageHead } from "@/components/ui";
import { getPortalPartner } from "@/lib/partner-portal";
import { ArrivalsImport } from "./import-form";

export const metadata: Metadata = { title: "Réserver pour vos clients", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function PartnerImportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, p = await getPortalPartner(token);
  if (!p) notFound();
  return (
    <main className="mx-auto grid w-full max-w-2xl min-w-0 gap-7 px-4 py-8">
      <Back href={`/partenaire/${token}`}>Espace partenaire</Back>
      <PageHead title="Réserver pour vos clients" lead={`Plusieurs arrivées en une fois, avec ${p.company}. Vous voyez chaque prix avant l’envoi.`} />
      <ArrivalsImport token={token} company={p.company} />
      <p className="text-sm text-muted">Le tableau est lu sur votre appareil. Seules les courses que vous envoyez sont enregistrées. N’y mettez aucune information de santé.</p>
    </main>
  );
}
