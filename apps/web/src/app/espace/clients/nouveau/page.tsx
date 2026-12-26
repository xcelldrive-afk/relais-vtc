import { Back } from "@/components/ui";
import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { hasFullApp, isDriverPilot } from "@/lib/pilot-config";
import { CreateClientForm } from "./create-client-form";

export const metadata: Metadata = { title: "Ajouter un client", robots: { index: false, follow: false } };
export default async function AddClientPage() {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  await driverIdOrRedirect();
  return <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
    <Back href="/espace/clients">Mes clients</Back>
    <header className="grid min-w-0 gap-2">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Ajouter un client</h1>
      <p className="max-w-prose text-muted">La fiche reste dans ton espace. Tu pourras ensuite créer ses courses et choisir ta commission pour chacune de celles que tu partages.</p>
    </header>
    <CreateClientForm requestId={randomUUID()} />
    <p className="text-xs text-muted">Aucun compte passager, e-mail, trajet ou paiement n’est créé à cette étape.{isDriverPilot(process.env) && " Utilise des données fictives pour la recette."}</p>
  </main>;
}
