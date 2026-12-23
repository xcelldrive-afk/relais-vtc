import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { isDriverPilot } from "@/lib/pilot-config";
import { CreateClientForm } from "./create-client-form";

export const metadata: Metadata = { title: "Ajouter un client", robots: { index: false, follow: false } };
export default async function AddClientPage() {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  await driverIdOrRedirect();
  return <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
    <Link href="/espace/clients" className="min-h-11 content-center text-sm font-semibold text-brand underline">← Mes clients</Link>
    <header className="grid gap-2 rounded-3xl bg-ink p-5 text-surface">
      <p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Espace chauffeur · Pilote</p>
      <h1 className="font-display text-3xl font-bold">Ajouter un client</h1>
      <p className="text-sm opacity-90">La fiche reste dans ton espace. Tu pourras ensuite créer ses courses et choisir ta commission pour chacune de celles que tu partages.</p>
    </header>
    <CreateClientForm requestId={randomUUID()} />
    <p className="text-xs text-muted">Aucun compte passager, e-mail, trajet ou paiement n’est créé à cette étape. Utilise des données fictives pour la recette.</p>
  </main>;
}
