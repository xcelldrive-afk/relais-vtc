import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { RelaisLoader } from "@/components/relais-mark";
import { Back, Notice, PageHead } from "@/components/ui";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { getBillingState } from "@/lib/documents/live";
import { LiveForm } from "./form";

export const metadata: Metadata = { title: "Factures", robots: { index: false } };

async function Content() {
  await connection();
  const s = await getBillingState(await adminIdOrNotFound());
  if (!s) return <Notice>Ce réglage n’est pas encore installé sur cette base.</Notice>;
  return <>
    <section className="grid gap-3 rounded-2xl border border-line bg-raised p-5">
      <h2 className="text-xl">{s.live ? "Les factures sont réelles" : "Les factures sont des essais"}</h2>
      <p className="text-muted">{s.live ? `${s.real} document${s.real > 1 ? "s" : ""} émis. Les numéros se suivent, sans trou, pour chaque chauffeur.` : "Chaque facture porte « Mode test, sans valeur comptable » et un numéro TEST. La première vraie facture de chaque chauffeur portera le numéro 1."}</p>
      <p>{s.ready} chauffeur{s.ready > 1 ? "s" : ""} sur {s.drivers} {s.ready > 1 ? "ont" : "a"} une société complète. Les autres doivent remplir « Ma facturation ».</p>
    </section>
    <LiveForm live={s.live} />
    <p className="text-sm text-muted">Les paiements en ligne ne changent pas : ils restent fermés. Le bon de commande, lui, est toujours réel.</p>
  </>;
}

export default function InvoicesPage() {
  return <main className="mx-auto grid w-full max-w-2xl gap-8 px-5 py-6"><Back href="/admin">Administration</Back><PageHead title="Factures" lead="Essais ou vraies factures, pour tous les chauffeurs." /><Suspense fallback={<RelaisLoader />}><Content /></Suspense></main>;
}
