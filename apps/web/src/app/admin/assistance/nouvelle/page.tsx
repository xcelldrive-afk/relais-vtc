import { Back } from "@/components/ui";
import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import { connection } from "next/server";
import { Suspense } from "react";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { listCompanies } from "@/lib/assistance";
import { MissionForm } from "./mission-form";

export const metadata: Metadata = { title: "Nouvelle mission", robots: { index: false } };

async function Content() {
  await connection();
  const adminId = await adminIdOrNotFound();
  const companies = (await listCompanies(adminId)).filter((c) => c.active);
  if (companies.length === 0) return <p className="text-muted">Ajoute d&apos;abord un assisteur.</p>;
  return <MissionForm companies={companies.map((c) => ({ id: c.id, name: c.name, marginBp: c.marginBp }))} />;
}

export default function NewMissionPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <Back href="/admin/assistance">Sociétés d&apos;assistance</Back>
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Nouvelle mission</h1>
      <p className="text-muted">
        La mission entre dans tes courses, confirmée, au montant accordé. Tu peux ensuite la faire ou la partager au réseau.
      </p>
      <Suspense fallback={<RelaisLoader />}>
        <Content />
      </Suspense>
    </main>
  );
}
